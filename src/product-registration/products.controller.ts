import {
  HttpCode,
  HttpStatus,
  Controller,
  Get,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  BadRequestException,
  UnauthorizedException,
  UploadedFile,
  UseInterceptors,
  StreamableFile,
  Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBody,
  ApiConsumes,
} from '@nestjs/swagger';
import { ProductRegistrationService } from './product-registration.service';
import { UrnTabReviewService } from './urn-tab-review.service';
import { UpdateUrnStatusDto } from './dto/update-urn-status.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { VendorPatchCertifiedProductDto } from './dto/vendor-patch-certified-product.dto';
import { adminImageMemoryMulterOptions } from '../common/upload/multer-universal.config';
import { VendorCertificateService } from './services/vendor-certificate.service';
import { ProcessRenewProductPerformanceService } from '../renew/process-renew-product-performance/process-renew-product-performance.service';
import { RenewDetailsService } from '../renew/services/renew-details.service';
import { mergeAllRenewProcessDocumentsOntoDetailRows, finalizeUrnProcessDocumentFieldsOnDetailRows } from './utils/urn-renew-process-documents.util';
import { mergeRenewProductPerformanceDocumentsOntoDetailRows } from './utils/urn-product-performance-documents.util';

@ApiTags('Products')
@Controller('products')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ProductsController {
  constructor(
    private readonly productRegistrationService: ProductRegistrationService,
    private readonly urnTabReviewService: UrnTabReviewService,
    private readonly vendorCertificateService: VendorCertificateService,
    private readonly processRenewProductPerformanceService: ProcessRenewProductPerformanceService,
    private readonly renewDetailsService: RenewDetailsService,
  ) {}

  @Get('renew-list')
  @ApiOperation({
    summary: 'Get products eligible for renewal',
    description:
      'Returns a list of certified products (product_status = 2) for the logged-in manufacturer that are expiring within 90 days (validtill_date < current_date + 90 days). Products are joined with categories collection to get category_name. Results are sorted by created_date DESC.',
  })
  @ApiResponse({
    status: 200,
    description: 'Renew list retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              product_id: { type: 'number', example: 1 },
              eoi_no: { type: 'string', example: 'GPMN012001' },
              urn_no: { type: 'string', example: 'URN-20240302120000' },
              product_name: { type: 'string', example: 'Solar Panel 100W' },
              product_details: {
                type: 'string',
                example: 'High-efficiency monocrystalline panel',
              },
              unit_count: {
                type: 'number',
                description: 'Manufacturing unit / plant count for this EOI',
                example: 2,
              },
              category_name: { type: 'string', example: 'Solar Panels' },
              validtill_date: {
                type: 'string',
                format: 'date-time',
                example: '2024-05-15T10:30:00.000Z',
              },
              product_status: { type: 'number', example: 2 },
              created_date: {
                type: 'string',
                format: 'date-time',
                example: '2024-03-02T12:00:00.000Z',
              },
            },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or missing token',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - Manufacturer ID not found in token',
  })
  async getRenewList(@CurrentUser() user: any) {
    try {
      if (!user?.manufacturerId) {
        throw new BadRequestException('Manufacturer ID not found in token');
      }

      const data = await this.productRegistrationService.getRenewList(
        user.manufacturerId,
      );

      return {
        success: true,
        data,
      };
    } catch (error: any) {
      console.error('Controller error:', error);
      throw error;
    }
  }

  @Patch('certified/:productId')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('productImage', adminImageMemoryMulterOptions()),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Vendor edit certified product',
    description:
      'Vendor-only patch endpoint for certified list edit popup. Allows updating product name, description, and optional image for the logged-in vendor.',
  })
  @ApiParam({
    name: 'productId',
    description: 'MongoDB product document _id',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        productName: { type: 'string' },
        productDetails: { type: 'string' },
        productImage: {
          type: 'string',
          format: 'binary',
          description: 'Optional product image (JPEG, PNG, GIF, WebP)',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Certified product updated' })
  @ApiResponse({
    status: 400,
    description: 'Not certified or no editable fields provided',
  })
  @ApiResponse({
    status: 404,
    description: 'Product not found for this vendor',
  })
  async vendorPatchCertifiedProduct(
    @CurrentUser() user: { manufacturerId?: string },
    @Param('productId') productId: string,
    @Body() dto: VendorPatchCertifiedProductDto,
    @UploadedFile() productImage?: Express.Multer.File,
  ) {
    if (!user?.manufacturerId) {
      throw new BadRequestException('Manufacturer ID not found in token');
    }

    const data = await this.productRegistrationService.vendorPatchCertifiedProduct(
      productId.trim(),
      dto,
      user.manufacturerId,
      productImage,
    );
    return {
      success: true,
      message: 'Certified product updated successfully',
      data,
    };
  }

  @Get('urn-tab-review/:urn_no')
  @ApiOperation({
    summary: 'Get vendor tab review status and admin comments',
    description:
      'Returns process-tab review status, rejection remarks, and admin `sectionReview` comments for **approved and rejected** tabs (certification and renewal). ' +
      '`restrictSaveAndNext` / `canSaveAndNext` are true only when the URN is in vendor resubmit (cert `urnStatus` 5 / renew 16) and the tab was rejected. ' +
      'Includes `tabAccess` — when urnStatus is 6–10 (after admin final submit, before certification fee approval), all process tabs are disabled except Quick View and Payment.',
  })
  @ApiParam({
    name: 'urn_no',
    description: 'URN number',
    example: 'URN-20240302120000',
  })
  @ApiQuery({
    name: 'renewalCycleId',
    required: false,
    type: String,
    description:
      'Renewal cycle ObjectId. Optional; when omitted, uses IN_PROGRESS then latest COMPLETED cycle.',
  })
  @ApiResponse({ status: 200, description: 'Vendor tab review guidance' })
  @ApiResponse({ status: 404, description: 'URN not found for this vendor' })
  async getVendorUrnTabReviewGuidance(
    @CurrentUser() user: { manufacturerId?: string },
    @Param('urn_no') urnNo: string,
    @Query('renewalCycleId') renewalCycleId?: string,
  ) {
    if (!user?.manufacturerId) {
      throw new BadRequestException('Manufacturer ID not found in token');
    }
    const data = await this.urnTabReviewService.getVendorUrnTabReviewGuidance(
      urnNo,
      user.manufacturerId,
      renewalCycleId,
    );
    return {
      success: true,
      message: 'Vendor URN tab review guidance retrieved',
      data,
      tabAccess: data.tabAccess,
    };
  }

  @Get('vendor-tab-access/:urn_no')
  @ApiOperation({
    summary: 'Vendor URN process tab enable/disable map',
    description:
      'Returns which vendor URN workspace tabs are enabled. After admin final submit (urnStatus 6–10), only `quick_view` and `payment` are enabled until certification fee is approved (urnStatus 11).',
  })
  @ApiParam({
    name: 'urn_no',
    description: 'URN number',
    example: 'URN-20240302120000',
  })
  async getVendorUrnTabAccess(
    @CurrentUser() user: { manufacturerId?: string },
    @Param('urn_no') urnNo: string,
  ) {
    if (!user?.manufacturerId) {
      throw new BadRequestException('Manufacturer ID not found in token');
    }
    const data = await this.urnTabReviewService.getVendorUrnTabAccess(
      urnNo,
      user.manufacturerId,
    );
    return {
      success: true,
      message: 'Vendor URN tab access retrieved',
      data,
      tabAccess: data,
    };
  }

  @Get('details/:urn_no')
  @ApiOperation({
    summary: 'Get complete product details by URN (vendor)',
    description:
      'Returns complete product details for all products with the specified URN, including categories, manufacturers, vendors, plants, payments, and **siteVisits** (admin-managed site visit locations for this URN). Each item in `data[]` also includes the same `siteVisits` array; top-level `siteVisits` / `site_visits` is provided for the URN process UI.',
  })
  @ApiParam({
    name: 'urn_no',
    description: 'URN number',
    example: 'URN-20240302120000',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description: 'Product details retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        siteVisits: {
          type: 'array',
          description: 'Site visit locations for this URN (read-only)',
        },
        site_visits: {
          type: 'array',
          description: 'Snake_case alias of siteVisits',
        },
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              siteVisits: {
                type: 'array',
                description: 'Same as top-level siteVisits',
              },
              product_details: {
                type: 'object',
                properties: {
                  _id: { type: 'string' },
                  productId: { type: 'number' },
                  eoiNo: { type: 'string' },
                  urnNo: { type: 'string' },
                  productName: { type: 'string' },
                  productImage: { type: 'string' },
                  plantCount: { type: 'number' },
                  productDetails: { type: 'string' },
                  productType: { type: 'number' },
                  productStatus: { type: 'number' },
                  productRenewStatus: { type: 'number' },
                  urnStatus: { type: 'number' },
                  createdDate: { type: 'string', format: 'date-time' },
                  updatedDate: { type: 'string', format: 'date-time' },
                },
              },
              category: {
                type: 'object',
                properties: {
                  _id: { type: 'string' },
                  categoryName: { type: 'string' },
                  categoryCode: { type: 'string' },
                },
                additionalProperties: true,
                description:
                  'Complete category document from categories collection (includes all available fields).',
              },
              manufacturer: {
                type: 'object',
                properties: {
                  _id: { type: 'string' },
                  manufacturerName: { type: 'string' },
                  gpInternalId: { type: 'string' },
                  manufacturerInitial: { type: 'string' },
                },
              },
              vendor: {
                type: 'object',
                properties: {
                  _id: { type: 'string' },
                  vendorName: { type: 'string' },
                  vendorEmail: { type: 'string' },
                  vendorPhone: { type: 'string' },
                },
              },
              plants: {
                type: 'array',
                items: { type: 'object' },
              },
              payments: {
                type: 'array',
                items: { type: 'object' },
              },
              product_design: {
                type: 'object',
                nullable: true,
                properties: {
                  _id: { type: 'string' },
                  productDesignId: { type: 'number' },
                  urnNo: { type: 'string' },
                  ecoVisionUpload: {
                    type: 'number',
                    description: '0=No File Available, 1=File Available',
                  },
                  statergies: {
                    type: 'string',
                    description: 'Product design strategies text (DB field name)',
                  },
                  strategies: {
                    type: 'string',
                    description: 'Same value as statergies (alias for clients)',
                  },
                  productDesignSupportingDocument: {
                    type: 'number',
                    description: '0=No File Available, 1=File Available',
                  },
                  productDesignStatus: {
                    type: 'number',
                    description: '0=Pending, 1=Completed',
                  },
                  measuresAndBenefits: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        measuresImplemented: { type: 'string' },
                        benefitsAchieved: { type: 'string' },
                      },
                    },
                  },
                  createdDate: { type: 'string', format: 'date-time' },
                  updatedDate: { type: 'string', format: 'date-time' },
                },
              },
              product_performance: {
                type: 'object',
                nullable: true,
                properties: {
                  _id: { type: 'string' },
                  processProductPerformanceId: { type: 'number' },
                  urnNo: { type: 'string' },
                  eoiNo: { type: 'string' },
                  productName: { type: 'string' },
                  testReportFileName: { type: 'string' },
                  testReportFiles: {
                    type: 'number',
                    description: '0=No File Available, 1=File Available',
                  },
                  renewalType: {
                    type: 'number',
                    description: '0=Not Renewed, >0 = Renewed no of times',
                  },
                  productPerformanceStatus: {
                    type: 'number',
                    description: '0=Pending, 1=Completed',
                  },
                  createdDate: { type: 'string', format: 'date-time' },
                  updatedDate: { type: 'string', format: 'date-time' },
                },
              },
              product_performance_documents: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    _id: { type: 'string' },
                    productDocumentId: { type: 'number' },
                    documentForm: { type: 'string' },
                    documentFormSubsection: { type: 'string' },
                    documentName: { type: 'string' },
                    documentOriginalName: { type: 'string' },
                    documentLink: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'No products found with the specified URN',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - URN number is required',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or missing token',
  })
  async getProductDetailsByUrn(
    @Param('urn_no') urnNo: string,
    @CurrentUser() user?: { manufacturerId?: string },
  ) {
    try {
      if (!urnNo || urnNo.trim() === '') {
        throw new BadRequestException('URN number is required');
      }

      const trimmedUrn = urnNo.trim();
      const manufacturerId = String(user?.manufacturerId ?? '').trim();
      if (!manufacturerId) {
        throw new UnauthorizedException(
          'Manufacturer ID is required. User must be associated with a manufacturer.',
        );
      }
      await this.productRegistrationService.assertVendorCanAccessUrn(
        trimmedUrn,
        manufacturerId,
      );

      const data = await this.productRegistrationService.getProductDetailsByUrn(
        trimmedUrn,
        { excludeExpired: true, enrichPlantsWithGeo: true },
      );

      let resolvedData = data as Array<Record<string, unknown>>;
      let renewProcessDocuments: Record<string, unknown> | null = null;
      const [renewPerformanceResult, renewProcessDocsResult] = await Promise.allSettled([
        this.processRenewProductPerformanceService.loadRenewProductPerformanceReadPayload(trimmedUrn),
        this.renewDetailsService.loadRenewProcessDocumentsReadPayload(trimmedUrn),
      ]);
      if (renewPerformanceResult.status === 'fulfilled') {
        try {
          resolvedData = mergeRenewProductPerformanceDocumentsOntoDetailRows(
            resolvedData,
            renewPerformanceResult.value as Record<string, unknown>,
          );
        } catch {
          /* renew performance merge is best-effort for certified vendor browse */
        }
      }
      if (renewProcessDocsResult.status === 'fulfilled') {
        renewProcessDocuments = renewProcessDocsResult.value as Record<string, unknown>;
        try {
          resolvedData = mergeAllRenewProcessDocumentsOntoDetailRows(
            resolvedData,
            renewProcessDocuments,
          );
        } catch {
          /* renew process document merge is best-effort for certified vendor browse */
        }
      }

      resolvedData = finalizeUrnProcessDocumentFieldsOnDetailRows(
        resolvedData,
        renewProcessDocuments ? [renewProcessDocuments] : [],
      );

      const siteVisits =
        (resolvedData[0] as { siteVisits?: unknown[] } | undefined)?.siteVisits ?? [];
      const firstDetails = resolvedData[0] as
        | {
            urnStatus?: number;
            productRenewStatus?: number;
            product_details?: {
              visibleRawMaterialSteps?: number[];
              urnStatus?: number;
              productRenewStatus?: number;
            };
            category?: { visibleRawMaterialSteps?: number[] };
          }
        | undefined;
      const visibleRawMaterialSteps =
        firstDetails?.product_details?.visibleRawMaterialSteps ??
        firstDetails?.category?.visibleRawMaterialSteps ??
        [];
      const urnStatus = Number(
        (firstDetails as { urnStatus?: number; product_details?: { urnStatus?: number } })
          ?.urnStatus ??
          firstDetails?.product_details?.urnStatus ??
          0,
      );
      const productRenewStatus = Number(
        (firstDetails as { productRenewStatus?: number; product_details?: { productRenewStatus?: number } })
          ?.productRenewStatus ??
          firstDetails?.product_details?.productRenewStatus ??
          0,
      );
      const tabAccess =
        user?.manufacturerId != null
          ? await this.urnTabReviewService.getVendorUrnTabAccess(
              trimmedUrn,
              String(user.manufacturerId),
            )
          : undefined;

      return {
        success: true,
        data: resolvedData,
        siteVisits,
        site_visits: siteVisits,
        visibleRawMaterialSteps,
        urnContext: {
          urnNo: trimmedUrn,
          urnStatus: urnStatus || null,
          productRenewStatus: productRenewStatus || null,
        },
        tabAccess,
      };
    } catch (error: any) {
      console.error('Controller error:', error);
      throw error;
    }
  }

  @Patch('urn-status')
  @ApiOperation({
    summary: 'Update URN status',
    description:
      'Updates the URN status for a product matching the logged-in manufacturer and urnNo. Activity logging is automatically performed for the status change.',
  })
  @ApiResponse({
    status: 200,
    description: 'URN status updated successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            productId: { type: 'number' },
            vendorId: { type: 'string' },
            manufacturerId: { type: 'string' },
            urnNo: { type: 'string' },
            eoiNo: { type: 'string' },
            productName: { type: 'string' },
            urnStatus: {
              type: 'number',
              description: 'Updated URN status (0-11)',
            },
            productStatus: {
              type: 'number',
              description:
                'Updated product status when optional `productStatus` is sent in request body',
            },
            updatedDate: { type: 'string', format: 'date-time' },
          },
        },
        message: { type: 'string', example: 'URN status updated successfully' },
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Product not found with the given manufacturer and urnNo',
  })
  @ApiResponse({ status: 400, description: 'Bad request - Invalid input data' })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or missing token',
  })
  async updateUrnStatus(
    @CurrentUser() user: any,
    @Body() updateUrnStatusDto: UpdateUrnStatusDto,
  ) {
    try {
      if (!user?.manufacturerId) {
        throw new BadRequestException('Manufacturer ID not found in token');
      }
      const data = await this.productRegistrationService.updateUrnStatus(
        updateUrnStatusDto,
        user.manufacturerId,
      );

      return {
        success: true,
        data: {
          _id: data._id,
          productId: data.productId,
          vendorId: data.vendorId,
          manufacturerId: data.manufacturerId,
          urnNo: data.urnNo,
          eoiNo: data.eoiNo,
          productName: data.productName,
          urnStatus: data.urnStatus,
          productStatus: data.productStatus,
          updatedDate: data.updatedDate,
        },
        message: 'URN status updated successfully',
      };
    } catch (error: any) {
      console.error('Controller error:', error);
      throw error;
    }
  }

  @Get('certificates/eoi/:productId/plants')
  @ApiOperation({
    summary: 'List plant certificates for a certified EOI',
    description:
      'Vendor-only. Returns each manufacturing plant under the EOI with individual download paths.',
  })
  @ApiParam({
    name: 'productId',
    description: 'MongoDB product document _id from certified list',
  })
  async listEoiPlantCertificates(
    @CurrentUser() user: { manufacturerId?: string },
    @Param('productId') productId: string,
  ) {
    if (!user?.manufacturerId) {
      throw new BadRequestException('Manufacturer ID not found in token');
    }
    const data = await this.vendorCertificateService.listEoiPlantCertificates(
      user.manufacturerId,
      productId,
    );
    return {
      message: 'Plant certificates retrieved successfully',
      data,
    };
  }

  @Get('certificates/eoi/:productId/plants/:plantId')
  @ApiOperation({
    summary: 'Download one plant certificate for a certified EOI',
    description:
      'Vendor-only. Downloads a single GreenPro certificate PDF for one manufacturing plant under the EOI.',
  })
  @ApiParam({ name: 'productId', description: 'MongoDB product _id' })
  @ApiParam({ name: 'plantId', description: 'MongoDB product_plants _id' })
  async downloadEoiPlantCertificate(
    @CurrentUser() user: { manufacturerId?: string },
    @Param('productId') productId: string,
    @Param('plantId') plantId: string,
  ): Promise<StreamableFile> {
    if (!user?.manufacturerId) {
      throw new BadRequestException('Manufacturer ID not found in token');
    }
    const file = await this.vendorCertificateService.downloadEoiPlantCertificate(
      user.manufacturerId,
      productId,
      plantId,
    );
    return new StreamableFile(file.buffer, {
      type: file.contentType,
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }

  @Get('certificates/eoi/:productId')
  @ApiOperation({
    summary: 'Download certified product certificate(s) for one EOI',
    description:
      'Vendor-only. Downloads GreenPro certificate PDF(s) for one certified product (`productStatus = 2`). ' +
      '**Default (`format=merged`)**: one PDF with one page per manufacturing plant. ' +
      '**`format=zip`**: separate PDF file per plant inside a ZIP archive.',
  })
  @ApiParam({
    name: 'productId',
    description: 'MongoDB product document _id from certified list',
  })
  @ApiResponse({ status: 200, description: 'Certificate PDF or ZIP download' })
  @ApiResponse({ status: 404, description: 'Certified product not found' })
  async downloadEoiCertificate(
    @CurrentUser() user: { manufacturerId?: string },
    @Param('productId') productId: string,
    @Query('format') format?: 'merged' | 'zip',
  ): Promise<StreamableFile> {
    if (!user?.manufacturerId) {
      throw new BadRequestException('Manufacturer ID not found in token');
    }
    const resolvedFormat = format === 'zip' ? 'zip' : 'merged';
    const file = await this.vendorCertificateService.downloadEoiCertificate(
      user.manufacturerId,
      productId,
      resolvedFormat,
    );
    return new StreamableFile(file.buffer, {
      type: file.contentType,
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }

  @Get('certificates/vendor/plant-count')
  @ApiOperation({
    summary: 'Count all plant certificates for certified vendor portfolio',
    description:
      'Vendor-only. Returns the total number of manufacturing plants across all certified EOIs for the logged-in vendor.',
  })
  async countVendorPlantCertificates(
    @CurrentUser() user: { manufacturerId?: string },
  ) {
    if (!user?.manufacturerId) {
      throw new BadRequestException('Manufacturer ID not found in token');
    }
    const plantCount =
      await this.vendorCertificateService.countVendorCertifiedPlantCertificates(
        user.manufacturerId,
      );
    return {
      message: 'Vendor plant certificate count retrieved successfully',
      data: { plantCount },
    };
  }

  @Get('certificates/vendor/bulk')
  @ApiOperation({
    summary: 'Bulk download certificates (batched at 100)',
    description:
      'Vendor-only. If ≤100 plant certificates → streams a merged PDF. ' +
      'If >100 and no `batch` query → returns JSON batch metadata. ' +
      'If `batch=N` → streams PDF for that batch (≤100 pages).',
  })
  @ApiResponse({ status: 200, description: 'PDF stream or batch metadata JSON' })
  @ApiResponse({ status: 404, description: 'No certified products found' })
  async bulkDownloadVendorCertificates(
    @CurrentUser() user: { manufacturerId?: string },
    @Query('batch') batchRaw?: string,
    @Res({ passthrough: true })
    res?: {
      setHeader: (k: string, v: string) => void;
    },
  ): Promise<StreamableFile | Record<string, unknown>> {
    if (!user?.manufacturerId) {
      throw new BadRequestException('Manufacturer ID not found in token');
    }
    const batchNum = batchRaw != null && String(batchRaw).trim() !== ''
      ? Number(batchRaw)
      : undefined;
    if (
      batchNum != null &&
      (!Number.isFinite(batchNum) || batchNum < 1 || !Number.isInteger(batchNum))
    ) {
      throw new BadRequestException('batch must be a positive integer');
    }

    const result = await this.vendorCertificateService.resolveBulkCertificates(
      user.manufacturerId,
      {
        batch: batchNum,
        downloadUrlBase: '/products/certificates/vendor/bulk',
      },
    );

    if (result.kind === 'meta') {
      return {
        message: 'Bulk certificate batches available',
        data: result.meta,
        ...result.meta,
      };
    }

    const file = result.file;
    if (res) {
      if (file.certificateCount != null) {
        res.setHeader('X-GreenPro-Certificate-Count', String(file.certificateCount));
      }
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${file.fileName}"`,
      );
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Disposition, Content-Type, X-GreenPro-Certificate-Count',
      );
    }
    return new StreamableFile(file.buffer, {
      type: 'application/pdf',
      disposition: `inline; filename="${file.fileName}"`,
    });
  }

  @Get('certificates/vendor/download')
  @ApiOperation({
    summary: 'Download all plant certificates for the vendor portfolio (legacy ZIP)',
    description:
      'Vendor-only. Prefer GET /products/certificates/vendor/bulk for batched PDFs. ' +
      'This endpoint still returns a ZIP of all plant certificates for backward compatibility.',
  })
  @ApiResponse({ status: 200, description: 'ZIP of plant certificate PDFs' })
  async downloadVendorAllCertifiedCertificates(
    @CurrentUser() user: { manufacturerId?: string },
    @Query('format') _format?: 'merged' | 'zip',
    @Res({ passthrough: true }) res?: { setHeader: (k: string, v: string) => void },
  ): Promise<StreamableFile> {
    if (!user?.manufacturerId) {
      throw new BadRequestException('Manufacturer ID not found in token');
    }
    const file =
      await this.vendorCertificateService.downloadVendorAllCertifiedCertificates(
        user.manufacturerId,
        'zip',
      );
    if (res) {
      if (file.certificateCount != null) {
        res.setHeader('X-GreenPro-Certificate-Count', String(file.certificateCount));
      }
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Disposition, Content-Type, X-GreenPro-Certificate-Count',
      );
    }
    return new StreamableFile(file.buffer, {
      type: 'application/zip',
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }

  @Get('certificates/urn/:urnNo/download')
  @ApiOperation({
    summary: 'Download all certificates for a URN (single PDF)',
    description:
      'Vendor-only. Merges all certified EOI certificates under the given URN into one PDF file (certificates appended page-by-page).',
  })
  @ApiParam({
    name: 'urnNo',
    description: 'URN number',
    example: 'URN-20260527122016',
  })
  @ApiResponse({ status: 200, description: 'Merged certificate PDF download' })
  @ApiResponse({ status: 404, description: 'No certified certificates found' })
  async downloadUrnCertificatesPdf(
    @CurrentUser() user: { manufacturerId?: string },
    @Param('urnNo') urnNo: string,
  ): Promise<StreamableFile> {
    if (!user?.manufacturerId) {
      throw new BadRequestException('Manufacturer ID not found in token');
    }
    const file = await this.vendorCertificateService.downloadUrnCertificatesPdf(
      user.manufacturerId,
      urnNo,
    );
    return new StreamableFile(file.buffer, {
      type: file.contentType,
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }
}
