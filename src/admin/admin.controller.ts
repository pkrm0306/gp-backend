import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  HttpCode,
  HttpStatus,
  Header,
  BadRequestException,
  NotFoundException,
  StreamableFile,
  applyDecorators,
} from '@nestjs/common';
import {
  FileFieldsInterceptor,
  FileInterceptor,
} from '@nestjs/platform-express';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiConsumes,
  ApiQuery,
  ApiHeader,
} from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { parseEventDateInput } from '../events/utils/event-date.util';
import {
  hasExplicitCategoryIdFields,
} from '../standards/utils/merge-category-ids.util';
import {
  mergeTeamMemberSectorIdsFromFormObject,
  hasExplicitTeamMemberSectorFields,
} from './utils/merge-team-member-sectors-from-form.util';
import { getTeamMemberSectorNameById } from './team-member-sectors.constants';
import {
  type BannerAuthUser,
  resolveBannerVendorScope,
} from './utils/banner-vendor-scope.util';
import { ManufacturersService } from '../manufacturers/manufacturers.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UpdateManufacturerDto } from './dto/update-manufacturer.dto';
import { ChangePasswordDto } from '../manufacturers/dto/change-password.dto';
import { UpdateProfileDto } from '../manufacturers/dto/update-manufacturer-profile.dto';
import { CreateTeamMemberDto } from './dto/create-team-member.dto';
import { EditTeamMemberDto } from './dto/edit-team-member.dto';
import { DeleteTeamMemberDto } from './dto/delete-team-member.dto';
import { CreateBannerDto } from './dto/create-banner.dto';
import { DeleteBannerDto } from './dto/delete-banner.dto';
import { UpdateBannerStatusDto } from './dto/update-banner-status.dto';
import { EditBannerDto } from './dto/edit-banner.dto';
import { ListTeamMembersQueryDto } from './dto/list-team-members-query.dto';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { ManufacturerReplyDto } from './dto/manufacturer-reply.dto';
import { ContactReplyDto } from './dto/contact-reply.dto';
import { ListNotificationsQueryDto } from './dto/list-notifications-query.dto';
import { DeleteNewsletterSubscriberDto } from './dto/delete-newsletter-subscriber.dto';
import { UpdateNewsletterSubscriberStatusDto } from './dto/update-newsletter-subscriber-status.dto';
import { DeleteContactMessageDto } from './dto/delete-contact-message.dto';
import { ListEventRegistrationsQueryDto } from './dto/list-event-registrations-query.dto';
import { UpdateEventRegistrationDto } from './dto/update-event-registration.dto';
import { Public } from '../common/decorators/public.decorator';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { validate } from 'class-validator';
import { plainToClass } from 'class-transformer';
import type { Express, Request } from 'express';
import { Permissions } from '../common/decorators/permissions.decorator';
import { AnyPermissions } from '../common/decorators/any-permissions.decorator';
import { AllowAuthenticatedAdminPortalUser } from '../common/decorators/allow-authenticated-admin-portal-user.decorator';
import {
  DASHBOARD_PERMISSION_CATALOG,
  PERMISSIONS,
  PRODUCTS_VIEW_ANY,
} from '../common/constants/permissions.constants';
import { BUSINESS_VERTICALS } from '../vendor-users/schemas/vendor-user.schema';
import {
  GALLERY_MAX_IMAGES,
  GALLERY_MAX_VIDEOS,
  GALLERY_TYPE_OPTIONS,
  GALLERY_TYPES,
  GalleryType,
} from '../gallery/schemas/gallery.schema';
import { GalleryService } from '../gallery/gallery.service';
import { uploadFile } from '../utils/upload-file.util';
import {
  BANNER_MEDIA_MULTIPART_FIELDS,
  createBannerDiskMulterOptions,
  pickBannerImageFile,
  pickBannerVideoFile,
} from './utils/banner-image-upload.util';
import {
  GALLERY_MEDIA_MULTIPART_FIELDS,
  galleryMediaMemoryMulterOptions,
  pickGalleryImageFiles,
  pickGalleryVideoFiles,
} from './utils/gallery-image-upload.util';
import { assertBannerVideoDurationWithinLimit } from './utils/banner-video-duration.util';
import {
  adminArticleMemoryMulterOptions,
  adminImageMemoryMulterOptions,
} from '../common/upload/multer-universal.config';
import { ARTICLE_MAX_IMAGES } from '../articles/schemas/article.schema';
import { EVENT_MAX_IMAGES } from '../events/schemas/event.schema';
import {
  DashboardActivityQueryDto,
  DashboardMetricsQueryDto,
  DashboardRecentProductsQueryDto,
} from './dto/dashboard-metrics-query.dto';
import { PaymentsService } from '../payments/payments.service';
import { AdminListPaymentsDto } from '../payments/dto/admin-list-payments.dto';
import {
  EVENT_HIGHLIGHT_DESCRIPTION_MAX,
  EVENT_HIGHLIGHT_HEADING_MAX,
  EVENT_HIGHLIGHTS_MAX,
  EVENT_PROGRAMME_DESCRIPTION_MAX,
  EVENT_PROGRAMME_TIME_MAX,
  EVENT_SESSIONS_OF_INTEREST_OPTION_ITEM_MAX,
  EVENT_SESSIONS_OF_INTEREST_OPTIONS_MAX,
  EVENT_TAG_ITEM_MAX,
  EVENT_TAGS_MAX,
  EVENT_VENUE_AND_TRAVEL_MAX,
  EVENT_WHO_SHOULD_ATTEND_ITEM_MAX,
  EVENT_WHO_SHOULD_ATTEND_MAX,
  normalizeEventTagsInput,
  normalizeEventHighlightsInput,
  normalizeProgrammeAtAGlanceInput,
  normalizeSessionsOfInterestOptionsInput,
  normalizeVenueAndTravelInput,
  normalizeWhoShouldAttendInput,
  pickFormArrayField,
} from '../events/utils/event-detail-sections.util';
import {
  ARTICLE_KEY_POINT_DESCRIPTION_MAX,
  ARTICLE_KEY_POINT_HEADING_MAX,
  ARTICLE_KEY_POINTS_MAX,
  ARTICLE_TAG_ITEM_MAX,
  ARTICLE_TAGS_MAX,
  ARTICLE_WHATS_INSIDE_ITEM_MAX,
  ARTICLE_WHATS_INSIDE_MAX,
  ARTICLE_WHO_ITS_FOR_ITEM_MAX,
  ARTICLE_WHO_ITS_FOR_MAX,
  normalizeKeyPointsInput,
  normalizeTagsInput,
  normalizeWhatsInsideInput,
  normalizeWhoItsForInput,
} from '../articles/utils/article-detail-sections.util';
import { VendorCertificateService } from '../product-registration/services/vendor-certificate.service';
import { Types } from 'mongoose';

const bannerImageMultipartFields = BANNER_MEDIA_MULTIPART_FIELDS;

async function resolveUploadedBannerVideoUrl(
  uploadedVideo?: Express.Multer.File,
  durationBody?: Record<string, unknown>,
): Promise<string | undefined> {
  if (!uploadedVideo) return undefined;
  assertBannerVideoDurationWithinLimit(uploadedVideo, durationBody);
  return (await uploadFile(uploadedVideo, 'banners')).fileUrl;
}

function mergeBannerVideoDurationBody(
  ...sources: Array<object | null | undefined>
): Record<string, unknown> {
  return Object.assign({}, ...sources.filter(Boolean)) as Record<string, unknown>;
}

function parseBannerClearVideoFlag(body: Record<string, unknown>): boolean {
  const raw = String(body.clearVideo ?? body.removeVideo ?? '').trim().toLowerCase();
  return raw === '1' || raw === 'true' || raw === 'yes';
}

const storage = diskStorage({
  destination: join(process.cwd(), 'uploads', 'manufacturers'),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = extname(file.originalname);
    cb(null, `manufacturer-${uniqueSuffix}${ext}`);
  },
});

const teamMemberStorage = diskStorage({
  destination: join(process.cwd(), 'uploads', 'team-members'),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = extname(file.originalname);
    cb(null, `team-member-${uniqueSuffix}${ext}`);
  },
});

const teamMemberImageInterceptor = FileInterceptor('image', {
  storage: teamMemberStorage,
  fileFilter: (req, file, cb) => {
    if (!file?.originalname) {
      cb(null, true);
      return;
    }
    const allowedMimes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif',
      'image/webp',
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(null, false);
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

function TeamMemberEditDocs() {
  return applyDecorators(
    HttpCode(HttpStatus.OK),
    UseInterceptors(teamMemberImageInterceptor),
    ApiOperation({
      summary: 'Edit team member',
      description:
        '**POST** or **PATCH** — same handler. Multipart form: **id** (team member from list), name, designation, email, mobile, optional **image** (270×400px recommended), social URLs. ' +
        '**businessVertical** is required and must be one of: Building Products, Industrial Products, Consumer Products, Facility Services. ' +
        '**Sectors** multiselect — fixed options only (GET **/admin/team-member/sector-options**): Building, Industries, Consumer Products, Facility Services. Send names or ids 1–4 via **sectors**, **sectors[]**, **sector_ids**, etc. Omit sector fields to leave assignment unchanged. Category fields are not accepted. ' +
        'Same JWT workarounds as create (**x-access-token** / **access_token**) if Bearer is dropped on multipart.',
    }),
    ApiConsumes('multipart/form-data'),
    ApiHeader({
      name: 'x-access-token',
      required: false,
      description:
        'Raw JWT if Bearer header is not sent (multipart / Swagger workaround)',
    }),
    ApiQuery({
      name: 'access_token',
      required: false,
      description: 'Raw JWT query fallback for multipart / Swagger',
    }),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Team member MongoDB id' },
          name: { type: 'string' },
          designation: { type: 'string' },
          email: { type: 'string' },
          mobile: { type: 'string' },
          displayOrder: { type: 'number', minimum: 1 },
          businessVertical: {
            type: 'string',
            enum: [...BUSINESS_VERTICALS],
          },
          image: { type: 'string', format: 'binary' },
          facebookUrl: { type: 'string' },
          twitterUrl: { type: 'string' },
          linkedinUrl: { type: 'string' },
          roleId: { type: 'string', description: 'Legacy single role id' },
          roleIds: {
            oneOf: [
              { type: 'array', items: { type: 'string' } },
              { type: 'string', description: 'JSON string array' },
            ],
          },
          'roleIds[]': {
            type: 'array',
            items: { type: 'string' },
            description: 'Repeated multipart fields for role ids',
          },
          sectors: {
            oneOf: [
              {
                type: 'array',
                items: {
                  oneOf: [{ type: 'integer' }, { type: 'string' }],
                },
              },
              { type: 'string', description: 'JSON array of sector names or ids' },
            ],
            description:
              'Multiselect: Building, Industries, Consumer Products, Facility Services',
          },
          sector: {
            oneOf: [{ type: 'integer' }, { type: 'string' }],
            description: 'Single sector name or id (1–4)',
          },
          'sectors[]': {
            oneOf: [
              { type: 'array', items: { type: 'integer' } },
              { type: 'string' },
            ],
          },
          sector_ids: {
            oneOf: [
              { type: 'array', items: { type: 'integer' } },
              { type: 'string' },
            ],
          },
          sectorIds: { type: 'string' },
        },
        required: [
          'id',
          'name',
          'email',
          'mobile',
          'displayOrder',
          'businessVertical',
        ],
      },
    }),
    ApiResponse({
      status: 200,
      description: 'Team member updated successfully',
    }),
    ApiResponse({ status: 404, description: 'Team member not found' }),
    ApiResponse({
      status: 409,
      description: 'Email or phone already exists for another member',
    }),
  );
}

@ApiTags('Admin')
@Controller('admin')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly galleryService: GalleryService,
    private readonly manufacturersService: ManufacturersService,
    private readonly paymentsService: PaymentsService,
    private readonly vendorCertificateService: VendorCertificateService,
  ) {}

  @Get('payments/list')
  @AnyPermissions(PERMISSIONS.PAYMENTS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Admin payment history (all vendors)',
    description:
      'Lists payment_details across the platform (registration, certification, renew). ' +
      'Same URN-based rules as the vendor GET /payments. Optional `manufacturerId` to scope one vendor. ' +
      'Omit `status` to include all statuses. Search matches URN, reference no., or manufacturer name/email.',
  })
  @ApiResponse({ status: 200, description: 'Payment history retrieved' })
  async listAdminPayments(@Query() query: AdminListPaymentsDto) {
    const result = await this.paymentsService.getAdminPayments(query);
    return {
      message: 'Payment history retrieved successfully',
      data: result.data,
      pagination: result.pagination,
      meta: result.meta,
      totalCount: result.pagination.totalCount,
      totalAmount: result.pagination.totalAmount ?? 0,
      totalPaidAmount:
        result.pagination.totalPaidAmount ?? result.pagination.totalAmount ?? 0,
      page: result.pagination.page,
      limit: result.pagination.limit,
      totalPages: result.pagination.totalPages,
    };
  }

  @Get('dashboard/metrics')
  @AnyPermissions(
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.DASHBOARD_MANUFACTURERS_VIEW,
    PERMISSIONS.DASHBOARD_PRODUCTS_VIEW,
    PERMISSIONS.DASHBOARD_CERTIFICATION_VIEW,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Admin dashboard metrics',
    description:
      'Returns dashboard KPIs, **charts** (product status breakdown, certified vs uncertified, URN pipeline, ' +
      'category certified counts, time-series), and **visibleSections** for RBAC. ' +
      'Query filters: `period`, `year`, `month`, `quarter`, `productStatus`, `categoryId`, `region`, `granularity`. ' +
      'See `data.charts.productStatusBreakdown`, `certifiedVsUncertified`, `urnPipeline`, `categoryCertified`. ' +
      'Revenue widgets use GET /admin/dashboard/revenue-analytics.',
  })
  @ApiResponse({ status: 200, description: 'Dashboard metrics retrieved' })
  async getDashboardMetrics(
    @CurrentUser()
    user: {
      role: string;
      type?: string;
      manufacturerId: string;
      userId: string;
    },
    @Query() query: DashboardMetricsQueryDto,
  ) {
    const filters = await this.adminService.resolveDashboardMetricsFilters(query);
    const data = await this.adminService.getDashboardMetricsForUser({
      role: user.role,
      type: user.type,
      manufacturerId: user.manufacturerId,
      userId: user.userId,
      filters,
      query,
    });
    return {
      message: 'Admin dashboard metrics retrieved successfully',
      data,
    };
  }

  @Get('dashboard/certified-vs-uncertified-products')
  @AnyPermissions(
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.DASHBOARD_PRODUCTS_VIEW,
    PERMISSIONS.DASHBOARD_CERTIFICATION_VIEW,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Certified vs uncertified product metrics',
    description:
      'Returns card totals + chart payload for certified and uncertified products on the admin dashboard.',
  })
  @ApiResponse({ status: 200, description: 'Certified vs uncertified metrics retrieved' })
  async getCertifiedVsUncertifiedProducts(
    @CurrentUser()
    user: {
      role: string;
      type?: string;
      manufacturerId: string;
      userId: string;
    },
    @Query() query: DashboardMetricsQueryDto,
  ) {
    const filters = await this.adminService.resolveDashboardMetricsFilters(query);
    const data = await this.adminService.getCertifiedVsUncertifiedProductsForUser({
      role: user.role,
      type: user.type,
      manufacturerId: user.manufacturerId,
      userId: user.userId,
      filters,
      query,
    });
    return {
      message: 'Certified vs uncertified product metrics retrieved successfully',
      data,
    };
  }

  @Get('dashboard/verified-vs-unverified-manufacturers')
  @AnyPermissions(
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.DASHBOARD_MANUFACTURERS_VIEW,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verified vs unverified manufacturer metrics',
    description:
      'Returns card totals + chart payload for verified and unverified manufacturers on the admin dashboard.',
  })
  @ApiResponse({ status: 200, description: 'Verified vs unverified manufacturer metrics retrieved' })
  async getVerifiedVsUnverifiedManufacturers(
    @CurrentUser()
    user: {
      role: string;
      type?: string;
      manufacturerId: string;
      userId: string;
    },
    @Query() query: DashboardMetricsQueryDto,
  ) {
    const filters = await this.adminService.resolveDashboardMetricsFilters(query);
    const data =
      await this.adminService.getVerifiedVsUnverifiedManufacturersForUser({
        role: user.role,
        type: user.type,
        manufacturerId: user.manufacturerId,
        userId: user.userId,
        filters,
        query,
      });
    return {
      message: 'Verified vs unverified manufacturer metrics retrieved successfully',
      data,
    };
  }

  @Get('dashboard/expired-products-impact')
  @AnyPermissions(
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.DASHBOARD_PRODUCTS_VIEW,
    PERMISSIONS.DASHBOARD_CERTIFICATION_VIEW,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Expired products impact tracking',
    description:
      'Returns expired certification impact totals (counts + percent) and chart payload for admin dashboard.',
  })
  @ApiResponse({ status: 200, description: 'Expired products impact metrics retrieved' })
  async getExpiredProductsImpact(
    @CurrentUser()
    user: {
      role: string;
      type?: string;
      manufacturerId: string;
      userId: string;
    },
    @Query() query: DashboardMetricsQueryDto,
  ) {
    const filters = await this.adminService.resolveDashboardMetricsFilters(query);
    const data = await this.adminService.getExpiredProductsImpactForUser({
      role: user.role,
      type: user.type,
      manufacturerId: user.manufacturerId,
      userId: user.userId,
      filters,
      query,
    });
    return {
      message: 'Expired products impact metrics retrieved successfully',
      data,
    };
  }

  @Get('dashboard/product-status-breakdown')
  @AnyPermissions(
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.DASHBOARD_PRODUCTS_VIEW,
    PERMISSIONS.DASHBOARD_CERTIFICATION_VIEW,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Product status breakdown for admin dashboard',
    description:
      'Returns certified, uncertified, expired, and renewed product counts plus chart payload. ' +
      'Same data as `GET /admin/dashboard/metrics` → `data.charts.productStatusBreakdown`.',
  })
  async getProductStatusBreakdown(@Query() query: DashboardMetricsQueryDto) {
    const filters = await this.adminService.resolveDashboardMetricsFilters(query);
    const data = await this.adminService.getProductStatusBreakdownForUser({
      filters,
      query,
    });
    return {
      message: 'Product status breakdown retrieved successfully',
      data,
    };
  }

  @Get('dashboard/urn-pipeline')
  @AnyPermissions(
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.DASHBOARD_CERTIFICATION_VIEW,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'URN certification pipeline counts',
    description:
      'Returns product counts per admin pipeline step (EOI → Certified). ' +
      'Same data as `GET /admin/dashboard/metrics` → `data.charts.urnPipeline`.',
  })
  async getUrnPipeline(@Query() query: DashboardMetricsQueryDto) {
    const filters = await this.adminService.resolveDashboardMetricsFilters(query);
    const data = await this.adminService.getUrnPipelineForUser({ filters, query });
    return {
      message: 'URN pipeline analytics retrieved successfully',
      data,
    };
  }

  @Get('dashboard/revenue-analytics')
  @AnyPermissions(PERMISSIONS.DASHBOARD_VIEW, PERMISSIONS.PAYMENTS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Revenue analytics for admin dashboard',
    description:
      'Returns donut (`distribution`: total centre + fee %/amount) and weekly line chart (`weeklyComparison`). ' +
      'Source: `payment_details` with `paymentStatus` 1–2, summed on `quoteAmount` (ex-GST). ' +
      'Filters: `period=last_month|this_month|this_week|this_year` (or alias `last_month`, `month`, `week`, `year`). ' +
      'Prefer GET /admin/dashboard/revenue for the same payload.',
  })
  @ApiResponse({ status: 200, description: 'Revenue analytics retrieved' })
  async getRevenueAnalytics(@Query() query: DashboardMetricsQueryDto) {
    const filters = await this.adminService.resolveDashboardMetricsFilters(query);
    const data = await this.adminService.getRevenueAnalyticsForUser({
      filters,
      query,
    });
    return {
      message: 'Revenue analytics retrieved successfully',
      data,
    };
  }

  @Get('dashboard/rejected-products-analytics')
  @AnyPermissions(
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.DASHBOARD_PRODUCTS_VIEW,
    PERMISSIONS.DASHBOARD_CERTIFICATION_VIEW,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Rejected products analytics',
    description:
      'Returns rejected-product totals, rejection rate, and chart payload for admin dashboard.',
  })
  @ApiResponse({ status: 200, description: 'Rejected products analytics retrieved' })
  async getRejectedProductsAnalytics(
    @CurrentUser()
    user: {
      role: string;
      type?: string;
      manufacturerId: string;
      userId: string;
    },
    @Query() query: DashboardMetricsQueryDto,
  ) {
    const filters = await this.adminService.resolveDashboardMetricsFilters(query);
    const data = await this.adminService.getRejectedProductsAnalyticsForUser({
      role: user.role,
      type: user.type,
      manufacturerId: user.manufacturerId,
      userId: user.userId,
      filters,
      query,
    });
    return {
      message: 'Rejected products analytics retrieved successfully',
      data,
    };
  }

  @Get('dashboard/filters')
  @AnyPermissions(
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.DASHBOARD_MANUFACTURERS_VIEW,
    PERMISSIONS.DASHBOARD_PRODUCTS_VIEW,
    PERMISSIONS.DASHBOARD_CERTIFICATION_VIEW,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Dashboard filter options',
    description:
      'Returns period/year/month labels and values for the admin dashboard filter bar. ' +
      'Use the same query param names when calling GET /admin/dashboard/metrics.',
  })
  getDashboardFilters() {
    return {
      message: 'Dashboard filter options retrieved successfully',
      data: this.adminService.getDashboardFilterOptions(),
    };
  }

  @Get('dashboard/recent-products')
  @AnyPermissions(
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.DASHBOARD_PRODUCTS_VIEW,
    ...PRODUCTS_VIEW_ANY,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Recent products for admin dashboard table',
    description:
      'Latest product/URN rows (same shape as POST /api/admin/products/list).',
  })
  async getDashboardRecentProducts(@Query() query: DashboardRecentProductsQueryDto) {
    const result = await this.adminService.getDashboardRecentProducts(
      query.page ?? 1,
      query.limit ?? 10,
    );
    return {
      message: 'Recent products retrieved successfully',
      data: result.data,
      total: result.total,
      page: result.page,
      limit: result.limit,
    };
  }

  @Get('dashboard/activity')
  @AnyPermissions(
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.DASHBOARD_CERTIFICATION_VIEW,
    ...PRODUCTS_VIEW_ANY,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Recent certification activity for admin dashboard',
  })
  async getDashboardActivity(@Query() query: DashboardActivityQueryDto) {
    const data = await this.adminService.getDashboardActivity(query.limit ?? 20);
    return {
      message: 'Dashboard activity retrieved successfully',
      data,
    };
  }

  private parseEventStatus(raw: unknown): number | undefined {
    if (raw === undefined || raw === null || String(raw).trim() === '') {
      return undefined;
    }
    const v = String(raw).trim().toLowerCase();
    if (v === '1' || v === 'active' || v === 'true') return 1;
    if (v === '0' || v === 'inactive' || v === 'false') return 0;
    throw new BadRequestException(
      'Invalid status. Use active/inactive (or 1/0)',
    );
  }

  private resolveEventDateRange(body: Record<string, unknown>): {
    eventStartDate: Date;
    eventEndDate: Date;
  } {
    const pick = (keys: string[]) => {
      for (const key of keys) {
        if (body?.[key] !== undefined) return body[key];
      }
      return undefined;
    };

    const startRaw =
      pick(['eventStartDate', 'event_start_date', 'startDate', 'start_date']) ??
      pick(['eventDate', 'date', 'event_date']);
    const endRaw =
      pick(['eventEndDate', 'event_end_date', 'endDate', 'end_date']) ?? startRaw;

    const eventStartDate = parseEventDateInput(startRaw);
    const eventEndDate = parseEventDateInput(endRaw);
    if (!eventStartDate) {
      throw new BadRequestException('Event start date is required.');
    }
    if (!eventEndDate) {
      throw new BadRequestException('Event end date is required.');
    }
    if (eventEndDate.getTime() < eventStartDate.getTime()) {
      throw new BadRequestException(
        'Event end date must be on or after the start date.',
      );
    }
    return { eventStartDate, eventEndDate };
  }

  private parseExternalUrlToggle(
    raw: unknown,
    required = false,
  ): boolean | undefined {
    if (raw === undefined || raw === null || String(raw).trim() === '') {
      if (required) {
        throw new BadRequestException('externalUrl is required (true/false)');
      }
      return undefined;
    }
    const v = String(raw).trim().toLowerCase();
    if (v === '1' || v === 'true' || v === 'yes' || v === 'on') return true;
    if (v === '0' || v === 'false' || v === 'no' || v === 'off') return false;
    throw new BadRequestException('Invalid externalUrl. Use true/false (or 1/0)');
  }

  private resolveExternalUrlRaw(body: any): unknown {
    return (
      body?.externalUrl ??
      body?.external_url ??
      body?.externalURL ??
      body?.isExternalUrl ??
      body?.is_external_url
    );
  }

  private readArticleShortDescription(body: any): string {
    return String(
      body?.shortDescription ??
        body?.short_description ??
        body?.shortDesc ??
        '',
    ).trim();
  }

  private parseGalleryType(raw: unknown, required = false): GalleryType | undefined {
    if (raw === undefined || raw === null || String(raw).trim() === '') {
      if (required) {
        throw new BadRequestException(
          `galleryType is required. Use one of: ${GALLERY_TYPES.join(', ')}`,
        );
      }
      return undefined;
    }
    const matched = this.resolveCanonicalGalleryType(String(raw));
    if (!matched) {
      throw new BadRequestException(
        `Invalid galleryType. Use one of: ${GALLERY_TYPES.join(', ')}`,
      );
    }
    return matched;
  }

  private resolveCanonicalGalleryType(value: string): GalleryType | undefined {
    const normalized = value.trim().toLowerCase();
    const direct = GALLERY_TYPES.find(
      (t) => t.toLowerCase() === normalized,
    );
    if (direct) return direct;

    const aliases: Record<string, GalleryType> = {
      'training and workshops': 'Training & Workshops',
      trainings: 'Training & Workshops',
      training: 'Training & Workshops',
      workshops: 'Training & Workshops',
      workshop: 'Training & Workshops',
      'site visits': 'Site Visits',
      'site visit': 'Site Visits',
      'site audits': 'Site Visits',
      'site audit': 'Site Visits',
      recognition: 'Recognition',
      awards: 'Recognition',
      award: 'Recognition',
      summits: 'Recognition',
      summit: 'Recognition',
    };
    return aliases[normalized];
  }

  private parseJsonStringArrayField(raw: unknown): string[] | undefined {
    if (raw === undefined || raw === null) return undefined;
    if (Array.isArray(raw)) {
      return raw.map((v) => String(v).trim()).filter(Boolean);
    }
    const text = String(raw).trim();
    if (!text) return [];
    try {
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        throw new BadRequestException('Expected a JSON array');
      }
      return parsed.map((v) => String(v).trim()).filter(Boolean);
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException('Invalid JSON array field');
    }
  }

  private assertGalleryImageCount(count: number): void {
    if (count > GALLERY_MAX_IMAGES) {
      throw new BadRequestException(
        `A gallery item can have at most ${GALLERY_MAX_IMAGES} images`,
      );
    }
  }

  private assertGalleryVideoCount(count: number): void {
    if (count > GALLERY_MAX_VIDEOS) {
      throw new BadRequestException(
        `A gallery item can have at most ${GALLERY_MAX_VIDEOS} videos`,
      );
    }
  }

  private assertArticleImageCount(count: number): void {
    if (count > ARTICLE_MAX_IMAGES) {
      throw new BadRequestException(
        `An article can have at most ${ARTICLE_MAX_IMAGES} images`,
      );
    }
  }

  /** Keep only the first N event images; extras are ignored (no error). */
  private takeFirstEventImages<T>(items: T[]): T[] {
    return items.slice(0, EVENT_MAX_IMAGES);
  }

  /** Article images via shared upload helper (local uploads/ or S3 when configured). */
  private async uploadArticleImageFiles(
    files: Express.Multer.File[],
  ): Promise<string[]> {
    const urls: string[] = [];
    for (const file of files) {
      if (!file?.buffer?.length && !file?.path) {
        continue;
      }
      const uploaded = await uploadFile(file, 'articles');
      urls.push(uploaded.fileUrl);
    }
    return urls;
  }

  private collectArticleImageFiles(files?: {
    image?: Express.Multer.File[];
    'image[]'?: Express.Multer.File[];
    images?: Express.Multer.File[];
  }): Express.Multer.File[] {
    return [
      ...(files?.image ?? []),
      ...(files?.['image[]'] ?? []),
      ...(files?.images ?? []),
    ];
  }

  /** Event images via shared upload helper (local uploads/ or S3 when configured). */
  private async uploadEventImageFiles(
    files: Express.Multer.File[],
  ): Promise<string[]> {
    const urls: string[] = [];
    for (const file of files) {
      if (!file?.buffer?.length && !file?.path) {
        continue;
      }
      const uploaded = await uploadFile(file, 'events');
      urls.push(uploaded.fileUrl);
    }
    return urls;
  }

  /**
   * Collect event image uploads. Prefer multi-image fields (`image` / `images`);
   * only fall back to legacy `eventImage` / `event_image` when those are empty,
   * so a client that sends both does not double-count past the max of 10.
   */
  private collectEventImageFiles(files?: {
    image?: Express.Multer.File[];
    'image[]'?: Express.Multer.File[];
    images?: Express.Multer.File[];
    eventImage?: Express.Multer.File[];
    event_image?: Express.Multer.File[];
  }): Express.Multer.File[] {
    const multi = [
      ...(files?.image ?? []),
      ...(files?.['image[]'] ?? []),
      ...(files?.images ?? []),
    ];
    if (multi.length > 0) {
      return this.dedupeMulterFiles(multi);
    }
    return this.dedupeMulterFiles([
      ...(files?.eventImage ?? []),
      ...(files?.event_image ?? []),
    ]);
  }

  private dedupeMulterFiles(
    files: Express.Multer.File[],
  ): Express.Multer.File[] {
    const seen = new Set<Express.Multer.File>();
    const out: Express.Multer.File[] = [];
    for (const file of files) {
      if (!file || seen.has(file)) continue;
      seen.add(file);
      out.push(file);
    }
    return out;
  }

  /** Unique keep-list of existing image URLs (order preserved). */
  private dedupeImageUrls(urls: string[]): string[] {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const url of urls) {
      const key = String(url).trim();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(key);
    }
    return out;
  }

  private normalizeTeamMemberRoleIds(body: any): string[] {
    const parseJsonArray = (value: string): string[] | null => {
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed.map((v) => String(v)) : null;
      } catch {
        return null;
      }
    };

    const candidates: string[] = [];
    const roleIdsArrayField = body?.['roleIds[]'];
    if (Array.isArray(roleIdsArrayField)) {
      candidates.push(...roleIdsArrayField.map((v: unknown) => String(v)));
    } else if (roleIdsArrayField !== undefined && roleIdsArrayField !== null) {
      candidates.push(String(roleIdsArrayField));
    }

    const roleIds = body?.roleIds;
    if (Array.isArray(roleIds)) {
      candidates.push(...roleIds.map((v: unknown) => String(v)));
    } else if (typeof roleIds === 'string') {
      const trimmed = roleIds.trim();
      const parsed = trimmed.startsWith('[') ? parseJsonArray(trimmed) : null;
      if (parsed) {
        candidates.push(...parsed);
      } else if (trimmed) {
        candidates.push(trimmed);
      }
    } else if (roleIds !== undefined && roleIds !== null) {
      candidates.push(String(roleIds));
    }

    const normalized = Array.from(
      new Set(
        candidates
          .map((v) => v.trim())
          .filter((v) => /^[a-fA-F0-9]{24}$/.test(v)),
      ),
    );
    if (normalized.length > 0) return normalized;

    const roleId = String(body?.roleId ?? '').trim();
    return /^[a-fA-F0-9]{24}$/.test(roleId) ? [roleId] : [];
  }

  private resolveBusinessVerticalInput(body: any): unknown {
    const direct =
      body?.businessVertical ??
      body?.business_vertical ??
      body?.businessvertical ??
      body?.vertical;
    if (direct !== undefined && direct !== null && String(direct).trim() !== '') {
      return direct;
    }

    try {
      const sectorIds = mergeTeamMemberSectorIdsFromFormObject(body);
      if (sectorIds.length > 0) {
        const name = getTeamMemberSectorNameById(sectorIds[0]);
        if (name) return name.toLowerCase();
      }
    } catch {
      // Invalid sector payload is handled when sectors are merged for persistence.
    }

    return undefined;
  }

  private mapGalleryResponse(item: any) {
    const images = Array.isArray(item?.galleryImages)
      ? item.galleryImages
      : item?.image
        ? [item.image]
        : item?.eventImage
          ? [item.eventImage]
          : [];
    const videos = Array.isArray(item?.galleryVideos)
      ? item.galleryVideos
      : item?.video
        ? [item.video]
        : [];
    const rawDate = item?.date ?? item?.eventDate;
    const normalizedDate =
      rawDate instanceof Date
        ? rawDate.toISOString().slice(0, 10)
        : rawDate
          ? /^\d{4}-\d{2}-\d{2}$/.test(String(rawDate).trim())
            ? String(rawDate).trim()
            : new Date(rawDate).toISOString().slice(0, 10)
          : '';
    return {
      id: item?.id,
      eventId: item?.galleryId ?? item?.eventId,
      title: item?.title ?? item?.eventName ?? '',
      galleryType: item?.galleryType ?? '',
      description: item?.description ?? item?.eventDescription ?? '',
      date: normalizedDate,
      image: images[0] ?? null,
      images,
      event_image: item?.gallery_image ?? item?.event_image ?? null,
      video: videos[0] ?? null,
      videos,
      gallery_video: item?.gallery_video ?? null,
    };
  }

  /** Gallery images/videos via shared upload helper (local uploads/ or S3 when configured). */
  private async uploadGalleryImageFiles(
    files: Express.Multer.File[],
  ): Promise<string[]> {
    const urls: string[] = [];
    for (const file of files) {
      if (!file?.buffer?.length && !file?.path) {
        continue;
      }
      const uploaded = await uploadFile(file, 'gallery');
      urls.push(uploaded.fileUrl);
    }
    return urls;
  }

  private async uploadGalleryVideoFiles(
    files: Express.Multer.File[],
  ): Promise<string[]> {
    return this.uploadGalleryImageFiles(files);
  }

  private mapArticleResponse(item: any) {
    const id = item?.id ?? (item?._id ? String(item._id) : undefined);
    const externalUrl = item?.externalUrl === true;
    const images = Array.isArray(item?.images)
      ? item.images.filter(Boolean)
      : item?.image
        ? [item.image]
        : [];
    return {
      id,
      title: item?.title ?? '',
      publisher: item?.publisher ?? '',
      description: item?.description ?? '',
      shortDescription:
        item?.shortDescription ??
        (externalUrl ? item?.description ?? '' : ''),
      date:
        item?.date instanceof Date
          ? item.date.toISOString().slice(0, 10)
          : item?.date
            ? new Date(item.date).toISOString().slice(0, 10)
            : '',
      image: images[0] ?? item?.image ?? null,
      article_image: item?.article_image ?? '',
      images,
      url: item?.url ?? '',
      externalUrl,
      whatsInside: Array.isArray(item?.whatsInside) ? item.whatsInside : [],
      keyPoints: Array.isArray(item?.keyPoints) ? item.keyPoints : [],
      whoItsFor: Array.isArray(item?.whoItsFor) ? item.whoItsFor : [],
      tags: Array.isArray(item?.tags) ? item.tags : [],
      is_active: Number(item?.status) === 1 || item?.is_active === true,
    };
  }

  /** Shared parser for article detail sections (multipart JSON arrays OK). */
  private parseCmsDetailSectionsFromBody(body: Record<string, unknown>) {
    const pick = (keys: string[]) => {
      for (const key of keys) {
        if (body?.[key] !== undefined) return body[key];
      }
      return undefined;
    };
    return {
      whatsInside: normalizeWhatsInsideInput(
        pick(['whatsInside', 'whats_inside', 'whatsinside']),
      ),
      keyPoints: normalizeKeyPointsInput(
        pick(['keyPoints', 'key_points', 'keyTakeaways', 'key_takeaways']),
      ),
      whoItsFor: normalizeWhoItsForInput(
        pick(['whoItsFor', 'who_its_for', 'whoIsItFor', 'who_is_it_for']),
      ),
      tags: normalizeTagsInput(pick(['tags'])),
    };
  }

  /** Parser for event detail sections (multipart JSON / indexed fields OK). */
  private parseEventDetailSectionsFromBody(body: Record<string, unknown>) {
    const pickScalar = (keys: string[]) => {
      for (const key of keys) {
        if (body?.[key] !== undefined) return body[key];
      }
      const lowerMap = new Map(
        Object.keys(body ?? {}).map((k) => [k.toLowerCase(), k] as const),
      );
      for (const key of keys) {
        const actual = lowerMap.get(key.toLowerCase());
        if (actual !== undefined && body?.[actual] !== undefined) {
          return body[actual];
        }
      }
      return undefined;
    };
    return {
      whoShouldAttend: normalizeWhoShouldAttendInput(
        pickFormArrayField(body, [
          'whoShouldAttend',
          'who_should_attend',
          'whoShouldAttendList',
        ]),
      ),
      eventHighlights: normalizeEventHighlightsInput(
        pickFormArrayField(body, [
          'eventHighlights',
          'event_highlights',
          'keyHighlights',
          'key_highlights',
          'keyThemes',
          'key_themes',
          'themes',
        ]),
      ),
      programmeAtAGlance: normalizeProgrammeAtAGlanceInput(
        pickFormArrayField(body, [
          'programmeAtAGlance',
          'programme_at_a_glance',
          'programAtAGlance',
          'programme',
        ]),
      ),
      venueAndTravel: normalizeVenueAndTravelInput(
        pickScalar(['venueAndTravel', 'venue_and_travel', 'venueTravel']),
      ),
      tags: normalizeEventTagsInput(pickFormArrayField(body, ['tags'])),
      sessionsOfInterestOptions: normalizeSessionsOfInterestOptionsInput(
        pickFormArrayField(body, [
          'sessionsOfInterestOptions',
          'sessions_of_interest_options',
          'registrationSessionsOptions',
          'registration_sessions_options',
        ]),
      ),
    };
  }

  @Patch('profile/edit')
  @AllowAuthenticatedAdminPortalUser()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Edit profile (unique GST + phone)',
    description:
      'Edits the logged-in vendor profile on the linked manufacturer. Blocks the update if GST number or phone already exists for another vendor. ' +
      '**gst** = GST certificate document URL path (or `https://…`); **gstNumber** = GSTIN; **companyLogo** = logo image URL; **pan** = PAN card document URL (**PDF, JPG, or PNG** file). Legacy: plain GSTIN may still be sent in **gst**.',
  })
  @ApiBody({ type: UpdateProfileDto })
  @ApiResponse({ status: 200, description: 'Profile updated successfully' })
  @ApiResponse({
    status: 400,
    description: 'Validation error or GST/phone already exists',
  })
  @ApiResponse({ status: 401, description: 'Invalid or expired token' })
  async editProfile(
    @CurrentUser() user: {
      userId: string;
      manufacturerId?: string;
      vendorId?: string;
    },
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    const profile = await this.manufacturersService.editProfile(
      user,
      updateProfileDto,
    );
    return { message: 'Profile updated successfully', data: profile };
  }

  @Get('banner/list')
  @Permissions(PERMISSIONS.BANNERS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List banners (vendor admin)',
    description:
      'Returns **this vendor’s** banners for the admin grid (ordered by sequence number): **title**, **description**, **sequenceNumber**, **is_active**, and **id**. IDs match **GET /admin/banner/:id** (vendor-scoped). For **all** active banners on the public site, use **GET /website/public/banners**.',
  })
  @ApiResponse({
    status: 200,
    description: 'Banner cards data',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Banners retrieved successfully' },
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              s_no: { type: 'number', example: 1 },
              id: { type: 'string' },
              title: { type: 'string' },
              sequenceNumber: { type: 'number' },
              description: { type: 'string' },
              is_active: { type: 'boolean' },
              imageSource: {
                type: 'string',
                enum: ['binary_upload', 'manual_url'],
                description: 'binary_upload = multipart file; manual_url = image URL/path',
              },
            },
          },
        },
        displayOrderMax: { type: 'number', example: 6 },
      },
    },
  })
  async listBanners(@CurrentUser() user: BannerAuthUser) {
    const vendorScope = resolveBannerVendorScope(user);
    const data = await this.adminService.listBanners(vendorScope);
    return { message: 'Banners retrieved successfully', data };
  }

  @Post('banner')
  @Permissions(PERMISSIONS.BANNERS_ADD)
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileFieldsInterceptor(bannerImageMultipartFields, createBannerDiskMulterOptions()),
  )
  @ApiOperation({
    summary: 'Create banner',
    description:
      'Creates a banner for the logged-in vendor. Provide an image (**image** / **bannerImage** / **banner_image** / **file**, or **imageUrl**) and/or a video (**video** / **bannerVideo** / **banner_video**, or a video file on the image field names). At least one of image or video is required.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        image: {
          type: 'string',
          format: 'binary',
          description: 'Image or video file (primary field name)',
        },
        bannerImage: { type: 'string', format: 'binary' },
        banner_image: { type: 'string', format: 'binary' },
        file: { type: 'string', format: 'binary' },
        video: { type: 'string', format: 'binary', description: 'Banner video (mp4/webm/mov)' },
        bannerVideo: { type: 'string', format: 'binary' },
        banner_video: { type: 'string', format: 'binary' },
        imageUrl: {
          type: 'string',
          description:
            'Public http(s) image URL or `/uploads/...` path. Optional when uploading a file or video.',
        },
        title: { type: 'string' },
        status: { type: 'string', enum: ['active', 'inactive'] },
        sequenceNumber: { type: 'number', example: 1 },
        imageSource: {
          type: 'string',
          enum: ['binary_upload', 'manual_url'],
          description:
            'Optional; server derives from whether multipart `image` or `imageUrl` was used.',
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Banner created successfully' })
  @ApiResponse({
    status: 400,
    description: 'Validation error or invalid vendor',
  })
  async createBanner(
    @CurrentUser() user: BannerAuthUser,
    @Body() body: any,
    @Req() req: Request,
    @UploadedFiles() files?: Record<string, Express.Multer.File[]>,
  ) {
    const vendorScope = resolveBannerVendorScope(user);
    const uploadedFile = pickBannerImageFile(files);
    const uploadedVideo = pickBannerVideoFile(files);
    if (String(body.videoUrl ?? body.video_url ?? '').trim()) {
      throw new BadRequestException(
        'Banner video must be uploaded from your device. Video URLs are not accepted.',
      );
    }
    const dto = plainToClass(CreateBannerDto, {
      imageUrl: body.imageUrl,
      title: body.title ?? body.heading,
      status: body.status,
      sequenceNumber:
        body.sequenceNumber ?? body.sequence ?? body.displayOrder ?? body.order,
      imageSource: body.imageSource,
      videoDurationSeconds: body.videoDurationSeconds,
    });
    const errors = await validate(dto);
    if (errors.length > 0) {
      const errorMessages = errors
        .map((error) => Object.values(error.constraints || {}))
        .flat();
      throw new BadRequestException(errorMessages.join(', '));
    }

    const imageUrl = uploadedFile
      ? (await uploadFile(uploadedFile, 'banners')).fileUrl
      : dto.imageUrl;
    const videoUrl = await resolveUploadedBannerVideoUrl(
      uploadedVideo,
      mergeBannerVideoDurationBody(req.body, body, dto),
    );
    if (!imageUrl && !videoUrl) {
      throw new BadRequestException(
        'Banner media is required (upload an image or video file, or provide imageUrl)',
      );
    }
    const resolvedImageSource = uploadedFile
      ? ('binary_upload' as const)
      : ('manual_url' as const);
    const data = await this.adminService.createBanner(
      vendorScope,
      { ...dto, imageUrl: imageUrl ?? '', ...(videoUrl ? { videoUrl } : {}) },
      resolvedImageSource,
      videoUrl ? 'binary_upload' : undefined,
    );
    return { message: 'Banner created successfully', data };
  }

  @Patch(['banner/:id', 'banner/:id/edit'])
  @Permissions(PERMISSIONS.BANNERS_UPDATE)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileFieldsInterceptor(bannerImageMultipartFields, createBannerDiskMulterOptions()),
  )
  @ApiOperation({
    summary: 'Edit banner',
    description:
      'Edits a banner for the logged-in vendor. Replace media by uploading an image (**image** / **bannerImage** / **banner_image** / **file**) and/or video (**video** / **bannerVideo** / **banner_video**), or by sending a new **imageUrl**. Video URLs are not accepted.',
  })
  @ApiParam({ name: 'id', description: 'Banner MongoDB id (from banner list)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        image: { type: 'string', format: 'binary' },
        bannerImage: { type: 'string', format: 'binary' },
        banner_image: { type: 'string', format: 'binary' },
        file: { type: 'string', format: 'binary' },
        video: { type: 'string', format: 'binary' },
        bannerVideo: { type: 'string', format: 'binary' },
        banner_video: { type: 'string', format: 'binary' },
        imageUrl: {
          type: 'string',
          description:
            'Optional public http(s) URL or `/uploads/...` path when not uploading a new file.',
        },
        title: { type: 'string' },
        status: { type: 'string', enum: ['active', 'inactive'] },
        sequenceNumber: { type: 'number', example: 1 },
        imageSource: {
          type: 'string',
          enum: ['binary_upload', 'manual_url'],
          description:
            'Optional; updated when a new image file or imageUrl is provided.',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Banner updated successfully' })
  @ApiResponse({ status: 400, description: 'Validation error / invalid id' })
  @ApiResponse({ status: 404, description: 'Banner not found' })
  async editBanner(
    @CurrentUser() user: BannerAuthUser,
    @Param('id') id: string,
    @Body() body: any,
    @Req() req: Request,
    @UploadedFiles() files?: Record<string, Express.Multer.File[]>,
  ) {
    const vendorScope = resolveBannerVendorScope(user);

    const uploadedFile = pickBannerImageFile(files);
    const uploadedVideo = pickBannerVideoFile(files);
    const clearVideo = parseBannerClearVideoFlag(body);

    if (String(body.videoUrl ?? body.video_url ?? '').trim() && !uploadedVideo) {
      throw new BadRequestException(
        'Banner video must be uploaded from your device. Video URLs are not accepted.',
      );
    }

    const dto = plainToClass(EditBannerDto, {
      imageUrl: body.imageUrl,
      title: body.title ?? body.heading,
      status: body.status,
      sequenceNumber: body.sequenceNumber,
      videoDurationSeconds: body.videoDurationSeconds,
    });

    const errors = await validate(dto, { skipMissingProperties: true });
    if (errors.length > 0) {
      const errorMessages = errors
        .map((error) => Object.values(error.constraints || {}))
        .flat();
      throw new BadRequestException(errorMessages.join(', '));
    }

    if (
      !uploadedFile &&
      !uploadedVideo &&
      !clearVideo &&
      dto.imageUrl === undefined &&
      dto.title === undefined &&
      dto.status === undefined &&
      dto.sequenceNumber === undefined
    ) {
      throw new BadRequestException('Provide at least one field to update');
    }

    const imageUrl = uploadedFile
      ? (await uploadFile(uploadedFile, 'banners')).fileUrl
      : dto.imageUrl;
    const imageSource = uploadedFile
      ? ('binary_upload' as const)
      : imageUrl
        ? ('manual_url' as const)
        : undefined;
    const videoUrl = await resolveUploadedBannerVideoUrl(
      uploadedVideo,
      mergeBannerVideoDurationBody(req.body, body, dto),
    );
    const data = await this.adminService.updateBanner(vendorScope, id, {
      ...(imageUrl
        ? { imageUrl, ...(imageSource ? { imageSource } : {}) }
        : {}),
      ...(clearVideo ? { clearVideo: true } : {}),
      ...(videoUrl ? { videoUrl, videoSource: 'binary_upload' as const } : {}),
      ...(dto.title !== undefined ? { title: dto.title } : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.sequenceNumber !== undefined
        ? { sequenceNumber: dto.sequenceNumber }
        : {}),
    });
    return { message: 'Banner updated successfully', data };
  }

  @Post('events/create')
  @Permissions(PERMISSIONS.EVENTS_ADD)
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        // Accept extras so we can keep the first EVENT_MAX_IMAGES (rest ignored).
        { name: 'image', maxCount: 50 },
        { name: 'image[]', maxCount: 50 }, 
        { name: 'images', maxCount: 50 },
        { name: 'eventImage', maxCount: 50 },
        { name: 'event_image', maxCount: 50 },
      ],
      adminImageMemoryMulterOptions(),
    ),
  )
  @ApiOperation({
    summary: 'Create event',
    description:
      `Creates an event (Admin panel). Multipart fields: eventName, images (first ${EVENT_MAX_IMAGES} kept; extras ignored), event start/end dates, times, location, format (inperson/online multiselect), description, contact person details, and detail sections (whoShouldAttend, eventHighlights, programmeAtAGlance, venueAndTravel, tags, sessionsOfInterestOptions). Programme at a glance accepts any number of {day?, time, description} entries (multiple per day allowed; at least one required). Array fields may be sent as JSON strings.`,
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['eventName', 'eventDate'],
      properties: {
        eventName: { type: 'string' },
        image: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          description: `Upload images (first ${EVENT_MAX_IMAGES} kept; extras ignored). Field name "image" or "images".`,
        },
        eventDate: { type: 'string', example: '2026-04-08' },
        eventStartDate: { type: 'string', example: '2026-04-08' },
        eventEndDate: { type: 'string', example: '2026-04-10' },
        eventStartTime: { type: 'string' },
        eventEndTime: { type: 'string' },
        eventLocation: { type: 'string' },
        format: {
          type: 'array',
          items: { type: 'string', enum: ['inperson', 'online'] },
          description:
            'Checkbox multiselect: inperson and/or online. Also accepts JSON string or comma-separated values.',
          example: ['inperson', 'online'],
        },
        eventDescription: {
          type: 'string',
          description: 'Event description section',
        },
        contactPersonName: { type: 'string' },
        contactPersonDesignation: { type: 'string' },
        contactPersonEmail: { type: 'string' },
        contactPersonPhone: { type: 'string' },
        whoShouldAttend: {
          type: 'string',
          description: `JSON array of strings (max ${EVENT_WHO_SHOULD_ATTEND_MAX} items, ${EVENT_WHO_SHOULD_ATTEND_ITEM_MAX} chars each)`,
          example: '["Architects and consultants","Manufacturers"]',
        },
        eventHighlights: {
          type: 'string',
          description: `JSON array of {heading, description} (max ${EVENT_HIGHLIGHTS_MAX}; heading ${EVENT_HIGHLIGHT_HEADING_MAX}, description ${EVENT_HIGHLIGHT_DESCRIPTION_MAX})`,
          example:
            '[{"heading":"Net-zero materials","description":"Pathways to lower embodied carbon in construction."}]',
        },
        programmeAtAGlance: {
          type: 'string',
          description: `JSON array of {day?, date?, time, description} slots, or nested {day, items:[{time, description}]} day wrappers — any number of entries; multiple per day allowed (time max ${EVENT_PROGRAMME_TIME_MAX}, description max ${EVENT_PROGRAMME_DESCRIPTION_MAX})`,
          example:
            '[{"day":1,"time":"09:00 AM","description":"Registration and welcome"},{"day":2,"time":"10:00 AM","description":"Workshops"}]',
        },
        venueAndTravel: {
          type: 'string',
          description: `Venue and travel notes (max ${EVENT_VENUE_AND_TRAVEL_MAX} chars)`,
        },
        tags: {
          type: 'string',
          description: `JSON array of strings (max ${EVENT_TAGS_MAX} items, ${EVENT_TAG_ITEM_MAX} chars each)`,
          example: '["Summit","Building materials","Eco-labels"]',
        },
        sessionsOfInterestOptions: {
          type: 'string',
          description: `JSON array of registration session checkbox labels (max ${EVENT_SESSIONS_OF_INTEREST_OPTIONS_MAX} items, ${EVENT_SESSIONS_OF_INTEREST_OPTION_ITEM_MAX} chars each). Empty hides the sessions block on the website.`,
          example: '["Opening keynote","Product showcase"]',
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Event created successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async createEvent(
    @Body() body: any,
    @UploadedFiles()
    files?: {
      image?: Express.Multer.File[];
      'image[]'?: Express.Multer.File[];
      images?: Express.Multer.File[];
      eventImage?: Express.Multer.File[];
      event_image?: Express.Multer.File[];
    },
  ) {
    const pick = (keys: string[]) => {
      for (const k of keys) {
        if (body?.[k] !== undefined) return body[k];
      }
      return undefined;
    };

    const dto = plainToClass(CreateEventDto, {
      eventName: pick(['eventName', 'title', 'name', 'event_name', 'event_title']),
      eventStartDate:
        pick(['eventStartDate', 'event_start_date', 'startDate', 'start_date']) ??
        pick(['eventDate', 'date', 'event_date']),
      eventEndDate:
        pick(['eventEndDate', 'event_end_date', 'endDate', 'end_date']) ??
        pick(['eventStartDate', 'event_start_date', 'startDate', 'start_date']) ??
        pick(['eventDate', 'date', 'event_date']),
      eventDate: pick(['eventDate', 'date', 'event_date']),
      eventStartTime: pick(['eventStartTime', 'startTime', 'event_start_time']),
      eventEndTime: pick(['eventEndTime', 'endTime', 'event_end_time']),
      eventLocation: pick(['eventLocation', 'location', 'event_location']),
      format:
        pickFormArrayField(body ?? {}, ['format', 'eventFormat', 'event_format']) ??
        pick(['format', 'eventFormat', 'event_format']),
      eventDescription: pick([
        'eventDescription',
        'description',
        'event_description',
      ]),
      contactPersonName: pick([
        'contactPersonName',
        'contact_person_name',
        'contactName',
      ]),
      contactPersonDesignation: pick([
        'contactPersonDesignation',
        'contact_person_designation',
        'contactDesignation',
      ]),
      contactPersonEmail: pick([
        'contactPersonEmail',
        'contactPersonemail',
        'contact_person_email',
        'contactEmail',
      ]),
      contactPersonPhone: pick([
        'contactPersonPhone',
        'contact_person_phone',
        'contactPhone',
      ]),
      registrationLink: pick(['registrationLink', 'registration_link']),
    });

    const errors = await validate(dto);
    if (errors.length > 0) {
      const errorMessages = errors
        .map((error) => Object.values(error.constraints || {}))
        .flat();
      throw new BadRequestException(errorMessages.join(', '));
    }

    const { eventStartDate, eventEndDate } = this.resolveEventDateRange(body);
    const eventStatus = this.parseEventStatus(
      pick(['eventStatus', 'status', 'is_active', 'active']),
    );
    // Programme at a glance is required on create (any number of time/description rows).
    const programmeRaw = pickFormArrayField(body ?? {}, [
      'programmeAtAGlance',
      'programme_at_a_glance',
      'programAtAGlance',
      'programme',
    ]);
    const detailSections = this.parseEventDetailSectionsFromBody({
      ...(body ?? {}),
      programmeAtAGlance: programmeRaw !== undefined ? programmeRaw : [],
    });

    const imageFiles = this.takeFirstEventImages(
      this.collectEventImageFiles(files),
    );
    const uploadedImages = await this.uploadEventImageFiles(imageFiles);
    const eventImage = uploadedImages[0];
    const data = await this.adminService.createEvent({
      eventName: dto.eventName,
      eventDate: eventStartDate,
      eventStartDate,
      eventEndDate,
      eventStartTime: dto.eventStartTime,
      eventEndTime: dto.eventEndTime,
      eventLocation: dto.eventLocation,
      format: dto.format,
      eventDescription: dto.eventDescription,
      contactPersonName: dto.contactPersonName,
      contactPersonDesignation: dto.contactPersonDesignation,
      contactPersonEmail: dto.contactPersonEmail,
      contactPersonPhone: dto.contactPersonPhone,
      registrationLink: dto.registrationLink,
      ...(detailSections.whoShouldAttend !== undefined
        ? { whoShouldAttend: detailSections.whoShouldAttend }
        : {}),
      ...(detailSections.eventHighlights !== undefined
        ? { eventHighlights: detailSections.eventHighlights }
        : {}),
      programmeAtAGlance: detailSections.programmeAtAGlance ?? [],
      ...(detailSections.venueAndTravel !== undefined
        ? { venueAndTravel: detailSections.venueAndTravel }
        : {}),
      ...(detailSections.tags !== undefined ? { tags: detailSections.tags } : {}),
      ...(detailSections.sessionsOfInterestOptions !== undefined
        ? { sessionsOfInterestOptions: detailSections.sessionsOfInterestOptions }
        : {}),
      ...(eventImage ? { eventImage, galleryImages: uploadedImages } : {}),
      ...(eventStatus !== undefined ? { eventStatus } : {}),
    });

    return { message: 'Event created successfully', data };
  }

  @Patch('events/:id/edit')
  @Permissions(PERMISSIONS.EVENTS_UPDATE)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        // Accept extras so we can keep the first EVENT_MAX_IMAGES (rest ignored).
        { name: 'image', maxCount: 50 },
        { name: 'image[]', maxCount: 50 },
        { name: 'images', maxCount: 50 },
        { name: 'eventImage', maxCount: 50 },
        { name: 'event_image', maxCount: 50 },
      ],
      adminImageMemoryMulterOptions(),
    ),
  )
  @ApiOperation({
    summary: 'Edit event',
    description:
      `Edits an event (Admin panel). Same fields as create, including format (inperson/online multiselect), detail sections (whoShouldAttend, eventHighlights, programmeAtAGlance, venueAndTravel, tags, sessionsOfInterestOptions) and images (first ${EVENT_MAX_IMAGES} of existingImages + new uploads kept; extras ignored). Pass existingImages as a JSON array of kept URLs and upload new files via image/images. Programme at a glance accepts any number of {day?, time, description} entries when sent. URL param \`id\` can be MongoDB _id or numeric eventId.`,
  })
  @ApiParam({ name: 'id', description: 'MongoDB _id OR numeric eventId' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        eventName: { type: 'string' },
        image: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          description: `Upload additional images (first ${EVENT_MAX_IMAGES} of existingImages + new files kept; extras ignored)`,
        },
        existingImages: {
          type: 'string',
          description: 'JSON array of existing image URLs to keep',
        },
        eventDate: { type: 'string', example: '09-04-2026' },
        eventStartDate: { type: 'string', example: '2026-04-08' },
        eventEndDate: { type: 'string', example: '2026-04-10' },
        eventStartTime: { type: 'string' },
        eventEndTime: { type: 'string' },
        eventLocation: { type: 'string' },
        format: {
          type: 'array',
          items: { type: 'string', enum: ['inperson', 'online'] },
          description:
            'Checkbox multiselect: inperson and/or online. Also accepts JSON string or comma-separated values.',
          example: ['inperson', 'online'],
        },
        eventDescription: {
          type: 'string',
          description: 'Event description section',
        },
        contactPersonName: { type: 'string' },
        contactPersonDesignation: { type: 'string' },
        contactPersonEmail: { type: 'string' },
        contactPersonPhone: { type: 'string' },
        whoShouldAttend: {
          type: 'string',
          description: `JSON array of strings (max ${EVENT_WHO_SHOULD_ATTEND_MAX} items)`,
        },
        eventHighlights: {
          type: 'string',
          description: `JSON array of {heading, description} (max ${EVENT_HIGHLIGHTS_MAX})`,
        },
        programmeAtAGlance: {
          type: 'string',
          description:
            'JSON array of {day?, date?, time, description} slots, or nested {day, items:[{time, description}]} — any number of entries; multiple per day allowed',
        },
        venueAndTravel: {
          type: 'string',
          description: `Venue and travel notes (max ${EVENT_VENUE_AND_TRAVEL_MAX} chars)`,
        },
        tags: {
          type: 'string',
          description: `JSON array of strings (max ${EVENT_TAGS_MAX} items)`,
        },
        sessionsOfInterestOptions: {
          type: 'string',
          description: `JSON array of registration session checkbox labels (max ${EVENT_SESSIONS_OF_INTEREST_OPTIONS_MAX} items, ${EVENT_SESSIONS_OF_INTEREST_OPTION_ITEM_MAX} chars each). Empty hides the sessions block on the website.`,
          example: '["Opening keynote","Product showcase"]',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Event updated successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async editEvent(
    @Param('id') id: string,
    @Body() body: any,
    @UploadedFiles()
    files?: {
      image?: Express.Multer.File[];
      'image[]'?: Express.Multer.File[];
      images?: Express.Multer.File[];
      eventImage?: Express.Multer.File[];
      event_image?: Express.Multer.File[];
    },
  ) {
    const pick = (keys: string[]) => {
      for (const k of keys) {
        if (body?.[k] !== undefined) return body[k];
      }
      return undefined;
    };

    const dto = plainToClass(UpdateEventDto, {
      eventName: pick(['eventName', 'title', 'name', 'event_name', 'event_title']),
      eventStartDate:
        pick(['eventStartDate', 'event_start_date', 'startDate', 'start_date']) ??
        pick(['eventDate', 'date', 'event_date']),
      eventEndDate:
        pick(['eventEndDate', 'event_end_date', 'endDate', 'end_date']) ??
        pick(['eventStartDate', 'event_start_date', 'startDate', 'start_date']) ??
        pick(['eventDate', 'date', 'event_date']),
      eventDate: pick(['eventDate', 'date', 'event_date']),
      eventStartTime: pick(['eventStartTime', 'startTime', 'event_start_time']),
      eventEndTime: pick(['eventEndTime', 'endTime', 'event_end_time']),
      eventLocation: pick(['eventLocation', 'location', 'event_location']),
      format:
        pickFormArrayField(body ?? {}, ['format', 'eventFormat', 'event_format']) ??
        pick(['format', 'eventFormat', 'event_format']),
      eventDescription: pick([
        'eventDescription',
        'description',
        'event_description',
      ]),
      contactPersonName: pick([
        'contactPersonName',
        'contact_person_name',
        'contactName',
      ]),
      contactPersonDesignation: pick([
        'contactPersonDesignation',
        'contact_person_designation',
        'contactDesignation',
      ]),
      contactPersonEmail: pick([
        'contactPersonEmail',
        'contactPersonemail',
        'contact_person_email',
        'contactEmail',
      ]),
      contactPersonPhone: pick([
        'contactPersonPhone',
        'contact_person_phone',
        'contactPhone',
      ]),
      registrationLink: pick(['registrationLink', 'registration_link']),
    });

    const errors = await validate(dto);
    if (errors.length > 0) {
      const errorMessages = errors
        .map((error) => Object.values(error.constraints || {}))
        .flat();
      throw new BadRequestException(errorMessages.join(', '));
    }

    let eventStartDate: Date | undefined;
    let eventEndDate: Date | undefined;
    if (
      dto.eventStartDate !== undefined ||
      dto.eventEndDate !== undefined ||
      dto.eventDate !== undefined
    ) {
      const resolved = this.resolveEventDateRange({
        eventStartDate: dto.eventStartDate ?? dto.eventDate,
        eventEndDate: dto.eventEndDate ?? dto.eventStartDate ?? dto.eventDate,
      });
      eventStartDate = resolved.eventStartDate;
      eventEndDate = resolved.eventEndDate;
    }
    const eventStatus = this.parseEventStatus(
      pick(['eventStatus', 'status', 'is_active', 'active']),
    );
    const detailSections = this.parseEventDetailSectionsFromBody(body ?? {});

    // Prefer existingImages; galleryImages is accepted as a keep-list alias.
    // Cap at EVENT_MAX_IMAGES: keep URLs first, then new uploads; extras ignored.
    const existingImages = this.parseJsonStringArrayField(
      body?.existingImages ?? body?.existing_images ?? body?.galleryImages,
    );
    const keepUrls =
      existingImages !== undefined
        ? this.takeFirstEventImages(this.dedupeImageUrls(existingImages))
        : undefined;
    const slotsLeft = EVENT_MAX_IMAGES - (keepUrls?.length ?? 0);
    const imageFiles = this.collectEventImageFiles(files).slice(0, slotsLeft);
    const uploadedImages = await this.uploadEventImageFiles(imageFiles);
    const mergedImages =
      keepUrls !== undefined || uploadedImages.length > 0
        ? [...(keepUrls ?? []), ...uploadedImages]
        : undefined;

    const data = await this.adminService.updateEvent(id, {
      ...(dto.eventName !== undefined ? { eventName: dto.eventName } : {}),
      ...(eventStartDate !== undefined ? { eventStartDate, eventDate: eventStartDate } : {}),
      ...(eventEndDate !== undefined ? { eventEndDate } : {}),
      ...(dto.eventStartTime !== undefined
        ? { eventStartTime: dto.eventStartTime }
        : {}),
      ...(dto.eventEndTime !== undefined
        ? { eventEndTime: dto.eventEndTime }
        : {}),
      ...(dto.eventLocation !== undefined
        ? { eventLocation: dto.eventLocation }
        : {}),
      ...(dto.format !== undefined ? { format: dto.format } : {}),
      ...(dto.eventDescription !== undefined
        ? { eventDescription: dto.eventDescription }
        : {}),
      ...(dto.contactPersonName !== undefined
        ? { contactPersonName: dto.contactPersonName }
        : {}),
      ...(dto.contactPersonDesignation !== undefined
        ? { contactPersonDesignation: dto.contactPersonDesignation }
        : {}),
      ...(dto.contactPersonEmail !== undefined
        ? { contactPersonEmail: dto.contactPersonEmail }
        : {}),
      ...(dto.contactPersonPhone !== undefined
        ? { contactPersonPhone: dto.contactPersonPhone }
        : {}),
      ...(dto.registrationLink !== undefined
        ? { registrationLink: dto.registrationLink }
        : {}),
      ...(detailSections.whoShouldAttend !== undefined
        ? { whoShouldAttend: detailSections.whoShouldAttend }
        : {}),
      ...(detailSections.eventHighlights !== undefined
        ? { eventHighlights: detailSections.eventHighlights }
        : {}),
      ...(detailSections.programmeAtAGlance !== undefined
        ? { programmeAtAGlance: detailSections.programmeAtAGlance }
        : {}),
      ...(detailSections.venueAndTravel !== undefined
        ? { venueAndTravel: detailSections.venueAndTravel }
        : {}),
      ...(detailSections.tags !== undefined ? { tags: detailSections.tags } : {}),
      ...(detailSections.sessionsOfInterestOptions !== undefined
        ? { sessionsOfInterestOptions: detailSections.sessionsOfInterestOptions }
        : {}),
      ...(eventStatus !== undefined ? { eventStatus } : {}),
      ...(mergedImages !== undefined
        ? {
            galleryImages: mergedImages,
            ...(mergedImages[0] ? { eventImage: mergedImages[0] } : {}),
          }
        : {}),
    });

    return { message: 'Event updated successfully', data };
  }

  @Post('gallery/create')
  @Permissions(PERMISSIONS.GALLERY_ADD)
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileFieldsInterceptor(
      GALLERY_MEDIA_MULTIPART_FIELDS,
      galleryMediaMemoryMulterOptions(),
    ),
  )
  @ApiOperation({
    summary: 'Create gallery item',
    description:
      'Creates a gallery item. Fields accepted: title, description, date, galleryType, image, video. ' +
      'Upload images (`image` / `images`) and/or videos (`video` / `videos`, or a video file on the image field). ' +
      'galleryType dropdown must only use: Training & Workshops, Site Visits, Recognition.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['title', 'date', 'galleryType'],
      properties: {
        title: { type: 'string' },
        description: { type: 'string' },
        date: { type: 'string', example: '2026-04-08' },
        galleryType: { type: 'string', enum: [...GALLERY_TYPES] },
        image: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          description:
            'Upload one or more images (or videos) with field name "image"',
        },
        video: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          description: 'Upload one or more videos (mp4/webm/mov)',
        },
        videos: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Gallery item created successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async createGallery(
    @Body() body: any,
    @UploadedFiles() files?: Record<string, Express.Multer.File[]>,
  ) {
    const allImages = pickGalleryImageFiles(files);
    const allVideos = pickGalleryVideoFiles(files);
    const pick = (keys: string[]) => {
      for (const k of keys) {
        if (body?.[k] !== undefined) return body[k];
      }
      return undefined;
    };
    const title = String(
      pick(['eventName', 'title', 'name', 'event_name', 'event_title']) ?? '',
    ).trim();
    const rawDate = String(
      pick(['eventDate', 'date', 'event_date']) ?? '',
    ).trim();
    const descriptionRaw = pick([
      'eventDescription',
      'description',
      'event_description',
    ]);
    const description =
      descriptionRaw === undefined || descriptionRaw === null
        ? undefined
        : String(descriptionRaw).trim();

    if (!title || title.length < 2) {
      throw new BadRequestException('title should not be empty');
    }
    if (!rawDate) {
      throw new BadRequestException('date should not be empty');
    }
    const eventDate = /^\d{2}-\d{2}-\d{4}$/.test(rawDate)
      ? new Date(
          `${rawDate.slice(6, 10)}-${rawDate.slice(3, 5)}-${rawDate.slice(0, 2)}`,
        )
      : new Date(rawDate);
    if (Number.isNaN(eventDate.getTime())) {
      throw new BadRequestException(
        'Invalid eventDate (expected ISO date/datetime)',
      );
    }
    const galleryImages = await this.uploadGalleryImageFiles(allImages);
    const galleryVideos = await this.uploadGalleryVideoFiles(allVideos);
    this.assertGalleryImageCount(galleryImages.length);
    this.assertGalleryVideoCount(galleryVideos.length);
    const galleryType = this.parseGalleryType(
      pick(['galleryType', 'type', 'category']),
      true,
    );
    const data = await this.galleryService.createGallery({
      title,
      date: eventDate,
      description,
      galleryType,
      ...(galleryImages.length
        ? { galleryImages, image: galleryImages[0] }
        : {}),
      ...(galleryVideos.length
        ? { galleryVideos, video: galleryVideos[0] }
        : {}),
    });
    return {
      message: 'Gallery item created successfully',
      data: this.mapGalleryResponse(data),
    };
  }

  @Patch('gallery/:id/edit')
  @Permissions(PERMISSIONS.GALLERY_UPDATE)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileFieldsInterceptor(
      GALLERY_MEDIA_MULTIPART_FIELDS,
      galleryMediaMemoryMulterOptions(),
    ),
  )
  @ApiOperation({
    summary: 'Edit gallery item',
    description:
      'Edits a gallery item by id. Fields accepted: title, description, date, galleryType, image, video. ' +
      'Replace/keep media with existingImages / existingVideos plus new image/video uploads. ' +
      'galleryType dropdown must only use: Training & Workshops, Site Visits, Recognition.',
  })
  @ApiParam({ name: 'id', description: 'MongoDB _id OR numeric eventId' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        description: { type: 'string' },
        date: { type: 'string', example: '2026-04-08' },
        galleryType: { type: 'string', enum: [...GALLERY_TYPES] },
        image: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          description:
            'Upload one or more images (or videos) with field name "image"',
        },
        video: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          description: 'Upload one or more videos (mp4/webm/mov)',
        },
        videos: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
        existingImages: {
          type: 'string',
          description: 'JSON array of image URLs to keep',
        },
        existingVideos: {
          type: 'string',
          description: 'JSON array of video URLs to keep',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Gallery item updated successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 404, description: 'Gallery item not found' })
  async editGallery(
    @Param('id') id: string,
    @Body() body: any,
    @UploadedFiles() files?: Record<string, Express.Multer.File[]>,
  ) {
    const allImages = pickGalleryImageFiles(files);
    const allVideos = pickGalleryVideoFiles(files);
    const pick = (keys: string[]) => {
      for (const k of keys) {
        if (body?.[k] !== undefined) return body[k];
      }
      return undefined;
    };
    const titleRaw = pick(['eventName', 'title', 'name', 'event_name', 'event_title']);
    const dateRaw = pick(['eventDate', 'date', 'event_date']);
    const descriptionRaw = pick([
      'eventDescription',
      'description',
      'event_description',
    ]);
    const title =
      titleRaw === undefined || titleRaw === null
        ? undefined
        : String(titleRaw).trim();
    const description =
      descriptionRaw === undefined || descriptionRaw === null
        ? undefined
        : String(descriptionRaw).trim();

    if (title !== undefined && title.length > 0 && title.length < 2) {
      throw new BadRequestException('title must be longer than or equal to 2 characters');
    }

    let eventDate: Date | undefined = undefined;
    if (dateRaw !== undefined && dateRaw !== null) {
      const raw = String(dateRaw).trim();
      if (!raw) {
        throw new BadRequestException('date should not be empty');
      }
      eventDate = /^\d{2}-\d{2}-\d{4}$/.test(raw)
        ? new Date(`${raw.slice(6, 10)}-${raw.slice(3, 5)}-${raw.slice(0, 2)}`)
        : new Date(raw);
      if (Number.isNaN(eventDate.getTime())) {
        throw new BadRequestException(
          'Invalid date (expected ISO date/datetime)',
        );
      }
    }
    const galleryType = this.parseGalleryType(
      pick(['galleryType', 'type', 'category']),
      false,
    );
    const existingImages = this.parseJsonStringArrayField(
      pick(['existingImages']),
    );
    const existingVideos = this.parseJsonStringArrayField(
      pick(['existingVideos', 'existing_videos']),
    );
    const uploadedImages = await this.uploadGalleryImageFiles(allImages);
    const uploadedVideos = await this.uploadGalleryVideoFiles(allVideos);
    const mergedGalleryImages =
      existingImages !== undefined || uploadedImages.length > 0
        ? [...(existingImages ?? []), ...uploadedImages]
        : undefined;
    const mergedGalleryVideos =
      existingVideos !== undefined || uploadedVideos.length > 0
        ? [...(existingVideos ?? []), ...uploadedVideos]
        : undefined;
    if (mergedGalleryImages !== undefined) {
      this.assertGalleryImageCount(mergedGalleryImages.length);
    }
    if (mergedGalleryVideos !== undefined) {
      this.assertGalleryVideoCount(mergedGalleryVideos.length);
    }
    const data = await this.galleryService.updateGallery(id, {
      ...(title !== undefined ? { title } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(eventDate !== undefined ? { date: eventDate } : {}),
      ...(galleryType !== undefined ? { galleryType } : {}),
      ...(mergedGalleryImages !== undefined
        ? {
            galleryImages: mergedGalleryImages,
            image: mergedGalleryImages[0],
          }
        : {}),
      ...(mergedGalleryVideos !== undefined
        ? {
            galleryVideos: mergedGalleryVideos,
            video: mergedGalleryVideos[0],
          }
        : {}),
    });
    return {
      message: 'Gallery item updated successfully',
      data: this.mapGalleryResponse(data),
    };
  }

  @Get('events/manage/list')
  @Permissions(PERMISSIONS.EVENTS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List all events (admin dashboard)',
    description:
      'Returns all events for the admin dashboard, including events whose end date has passed. Website visibility is derived from event end date, not manual status.',
  })
  @ApiResponse({ status: 200, description: 'Events retrieved successfully' })
  async listEventsForAdmin() {
    const data = await this.adminService.listEvents('event');
    return { message: 'Events retrieved successfully', data };
  }

  @Get('event-registrations/list')
  @Permissions(PERMISSIONS.EVENTS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List event registrations',
    description:
      'Paginated admin list of public event registrations. Filters: search (eventSlug/title), eventSlug, attendanceMode, participantRole, status, from/to date range. Sorted by createdAt newest first.',
  })
  @ApiResponse({ status: 200, description: 'Event registrations list' })
  async listEventRegistrations(@Query() query: ListEventRegistrationsQueryDto) {
    const result = await this.adminService.listEventRegistrations(query);
    return {
      message: 'Event registrations retrieved successfully',
      data: result.data,
      totalCount: result.totalCount,
      currentPage: result.currentPage,
      totalPages: result.totalPages,
      page: result.page,
      limit: result.limit,
    };
  }

  @Get('event-registrations/export')
  @Permissions(PERMISSIONS.EVENTS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Export event registrations CSV',
    description:
      'CSV export of filtered event registrations (same filters as list).',
  })
  @ApiResponse({ status: 200, description: 'CSV file' })
  async exportEventRegistrations(
    @Query() query: ListEventRegistrationsQueryDto,
  ): Promise<StreamableFile> {
    const file = await this.adminService.exportEventRegistrationsCsv(query);
    return new StreamableFile(file.buffer, {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }

  @Get('event-registrations/counts')
  @Permissions(PERMISSIONS.EVENTS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Event registration counts',
    description:
      'Dashboard helper: total registrations, optionally filtered by eventSlug, plus per-event breakdown when no slug is given.',
  })
  @ApiQuery({ name: 'eventSlug', required: false, type: String })
  async countEventRegistrations(@Query('eventSlug') eventSlug?: string) {
    const data =
      await this.adminService.countEventRegistrationsByEventSlug(eventSlug);
    return { message: 'Event registration counts retrieved', data };
  }

  @Get('event-registrations/:id')
  @Permissions(PERMISSIONS.EVENTS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'View event registration',
    description:
      'Full registration detail including sessionsOfInterest, notes, consent, sourcePath, and a relatedEvent link when a matching CMS event is found.',
  })
  @ApiParam({ name: 'id', description: 'Registration MongoDB id' })
  @ApiResponse({ status: 200, description: 'Event registration details' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async getEventRegistration(@Param('id') id: string) {
    const data = await this.adminService.getEventRegistrationById(id);
    return { message: 'Event registration retrieved successfully', data };
  }

  @Patch('event-registrations/:id')
  @Permissions(PERMISSIONS.EVENTS_UPDATE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Update event registration status / admin notes',
  })
  @ApiParam({ name: 'id', description: 'Registration MongoDB id' })
  @ApiBody({ type: UpdateEventRegistrationDto })
  @ApiResponse({ status: 200, description: 'Updated' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async updateEventRegistration(
    @Param('id') id: string,
    @Body() dto: UpdateEventRegistrationDto,
  ) {
    const data = await this.adminService.updateEventRegistration(id, dto);
    return { message: 'Event registration updated successfully', data };
  }

  @Get('events/list')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List events (public website)',
    description:
      'Returns paginated published events (eventStatus=1) for the public website events page (past and upcoming). Default: page=1, limit=10. Each row includes `is_active` based on whether the event end date has passed.',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    example: 1,
    description: 'Page number (1-based). Default 1.',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 10,
    description: 'Items per page. Default 10, max 50.',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated events list',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Events retrieved successfully' },
        pagination: {
          type: 'object',
          properties: {
            page: { type: 'number', example: 1 },
            limit: { type: 'number', example: 10 },
            perPage: { type: 'number', example: 10 },
            total: { type: 'number', example: 25 },
            totalPages: { type: 'number', example: 3 },
          },
        },
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              s_no: { type: 'number', example: 1 },
              id: { type: 'string' },
              eventId: { type: 'number', nullable: true },
              image: { type: 'string', nullable: true },
              eventName: { type: 'string' },
              dateTime: { type: 'string', example: '2026-03-25 03:00 PM' },
              location: { type: 'string' },
              is_active: { type: 'boolean' },
            },
          },
        },
      },
    },
  })
  @Public()
  async listEvents(
    @Query('page') pageRaw?: string,
    @Query('limit') limitRaw?: string,
  ) {
    const pageNum = Number.parseInt(String(pageRaw ?? '1'), 10);
    const limitNum = Number.parseInt(String(limitRaw ?? '10'), 10);
    const page = Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1;
    const limit =
      Number.isFinite(limitNum) && limitNum > 0
        ? Math.min(limitNum, 50)
        : 10;
    const result = await this.adminService.listEventsPaginated(page, limit, {
      activeOnly: true,
    });
    return {
      message: 'Events retrieved successfully',
      pagination: result.pagination,
      data: result.data,
    };
  }

  @Get('gallery/types')
  @Permissions(PERMISSIONS.GALLERY_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Gallery type options for add/edit dropdown',
    description:
      'Returns only the gallery tabs allowed in admin add/edit: Training & Workshops, Site Visits, Recognition.',
  })
  @ApiResponse({
    status: 200,
    description: 'Gallery type options',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string' },
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              value: { type: 'string', enum: [...GALLERY_TYPES] },
              label: { type: 'string', enum: [...GALLERY_TYPES] },
            },
          },
        },
      },
    },
  })
  async listGalleryTypes() {
    return {
      message: 'Gallery types retrieved successfully',
      data: GALLERY_TYPE_OPTIONS,
    };
  }

  @Get('gallery/list')
  @Permissions(PERMISSIONS.GALLERY_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List gallery items (admin)',
    description:
      'Returns paginated gallery items for the admin CMS. Default: page=1, limit=50.',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    example: 1,
    description: 'Page number (1-based). Default 1.',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 50,
    description: 'Items per page. Default 50, max 50.',
  })
  @ApiResponse({
    status: 200,
    description: 'Gallery list',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Gallery retrieved successfully' },
        pagination: {
          type: 'object',
          properties: {
            page: { type: 'number', example: 1 },
            perPage: { type: 'number', example: 50 },
            total: { type: 'number', example: 145 },
            totalPages: { type: 'number', example: 3 },
          },
        },
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              s_no: { type: 'number', example: 1 },
              id: { type: 'string' },
              eventId: { type: 'number', nullable: true },
              title: { type: 'string' },
              galleryType: { type: 'string', enum: [...GALLERY_TYPES] },
              description: { type: 'string' },
              date: { type: 'string', example: '2026-03-25' },
              image: { type: 'string', nullable: true },
              images: {
                type: 'array',
                items: { type: 'string' },
              },
              event_image: { type: 'string', nullable: true },
              is_active: { type: 'boolean' },
            },
          },
        },
      },
    },
  })
  async listGallery(
    @Query('page') pageRaw?: string,
    @Query('limit') limitRaw?: string,
  ) {
    const pageNum = Number.parseInt(String(pageRaw ?? '1'), 10);
    const limitNum = Number.parseInt(String(limitRaw ?? '50'), 10);
    const page = Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1;
    const limit =
      Number.isFinite(limitNum) && limitNum > 0
        ? Math.min(limitNum, 50)
        : 50;
    const result = await this.galleryService.listGalleryPaginated(page, limit, {
      activeOnly: false,
    });
    const data = result.data.map((r: any) => ({
      s_no: r.s_no,
      ...this.mapGalleryResponse(r),
      is_active: r.is_active,
    }));
    return {
      message: 'Gallery retrieved successfully',
      pagination: {
        ...result.pagination,
        limit: result.pagination.perPage,
      },
      data,
    };
  }

  @Get('gallery/:id')
  @Permissions(PERMISSIONS.GALLERY_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get gallery item by id (admin)',
    description:
      'Returns one gallery item for edit/view with fields: title, description, date, image, images.',
  })
  @ApiParam({ name: 'id', description: 'MongoDB _id OR numeric eventId' })
  @ApiResponse({ status: 200, description: 'Gallery item retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  @ApiResponse({ status: 404, description: 'Gallery item not found' })
  async getGalleryById(@Param('id') id: string) {
    const item: any = await this.galleryService.getGalleryById(id);
    const data = this.mapGalleryResponse(item);
    return { message: 'Gallery item retrieved successfully', data };
  }

  @Patch('gallery/:id/status')
  @Permissions(PERMISSIONS.GALLERY_STATUS)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Set/toggle gallery status',
    description:
      'Sets gallery item status to active/inactive. If body status is omitted, backend toggles current status.',
  })
  @ApiParam({ name: 'id', description: 'MongoDB _id OR numeric eventId' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['active', 'inactive'] },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Gallery status updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid id/status' })
  @ApiResponse({ status: 404, description: 'Gallery item not found' })
  async updateGalleryStatus(
    @Param('id') id: string,
    @Body() body: { status?: string },
  ) {
    const status = this.parseEventStatus(body?.status);
    const data = await this.galleryService.setOrToggleGalleryStatus(id, status);
    return { message: 'Gallery status updated successfully', data };
  }

  @Post('articles/create')
  @Permissions(PERMISSIONS.ARTICLES_ADD)
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'image', maxCount: ARTICLE_MAX_IMAGES },
        { name: 'image[]', maxCount: ARTICLE_MAX_IMAGES },
        { name: 'images', maxCount: ARTICLE_MAX_IMAGES },
      ],
      adminArticleMemoryMulterOptions(),
    ),
  )
  @ApiOperation({
    summary: 'Create article',
    description:
      `Creates an article with title, publisher, date, up to ${ARTICLE_MAX_IMAGES} images (1st = heading; all shown below What's inside), externalUrl toggle, detail sections (whatsInside, keyPoints, whoItsFor, tags) and status. If externalUrl=false, description is required and url is hidden. If externalUrl=true, url and shortDescription are required and full description is hidden. Array fields may be sent as JSON strings in multipart.`,
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['title', 'date', 'image'],
      properties: {
        title: { type: 'string' },
        publisher: {
          type: 'string',
          description: 'Publisher / source name (plain text)',
          example: 'IGBC',
        },
        description: { type: 'string' },
        shortDescription: { type: 'string' },
        date: { type: 'string', example: '2026-05-05' },
        externalUrl: { type: 'boolean', default: false },
        image: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          description: `Upload 1–${ARTICLE_MAX_IMAGES} images (field name "image"). First image is the heading; all images appear below What's inside.`,
        },
        url: { type: 'string' },
        whatsInside: {
          type: 'string',
          description: `JSON array of strings (max ${ARTICLE_WHATS_INSIDE_MAX} items, ${ARTICLE_WHATS_INSIDE_ITEM_MAX} chars each)`,
          example: '["Introduction to Green Building","Cement and manufacturing"]',
        },
        keyPoints: {
          type: 'string',
          description: `JSON array of {heading, description} (max ${ARTICLE_KEY_POINTS_MAX}; heading ${ARTICLE_KEY_POINT_HEADING_MAX}, description ${ARTICLE_KEY_POINT_DESCRIPTION_MAX})`,
          example:
            '[{"heading":"Standardization","description":"Clearer standards help procurement teams compare materials."}]',
        },
        whoItsFor: {
          type: 'string',
          description: `JSON array of strings (max ${ARTICLE_WHO_ITS_FOR_MAX} items, ${ARTICLE_WHO_ITS_FOR_ITEM_MAX} chars each)`,
          example: '["Architects and consultants","Government and corporate procurement teams"]',
        },
        tags: {
          type: 'string',
          description: `JSON array of strings (max ${ARTICLE_TAGS_MAX} items, ${ARTICLE_TAG_ITEM_MAX} chars each)`,
          example: '["Event","Building materials","Eco-labels"]',
        },
        status: { type: 'string', enum: ['active', 'inactive'] },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Article created successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async createArticle(
    @Body() body: any,
    @UploadedFiles()
    files?: {
      image?: Express.Multer.File[];
      'image[]'?: Express.Multer.File[];
      images?: Express.Multer.File[];
    },
  ) {
    const title = String(body?.title ?? '').trim();
    if (!title) throw new BadRequestException('title is required');
    const publisher = String(body?.publisher ?? '').trim();
    const rawDate = String(body?.date ?? '').trim();
    if (!rawDate) throw new BadRequestException('date is required');
    const date = /^\d{2}-\d{2}-\d{4}$/.test(rawDate)
      ? new Date(
          `${rawDate.slice(6, 10)}-${rawDate.slice(3, 5)}-${rawDate.slice(0, 2)}`,
        )
      : new Date(rawDate);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('Invalid date (expected ISO date/datetime)');
    }
    const description = String(body?.description ?? '').trim();
    const shortDescription = this.readArticleShortDescription(body);
    const url = String(body?.url ?? '').trim();
    const explicitExternalUrl = this.parseExternalUrlToggle(
      this.resolveExternalUrlRaw(body),
    );
    const inferredExternalUrl =
      explicitExternalUrl ??
      (url && shortDescription && !description
        ? true
        : description && !url
          ? false
          : url && !description
            ? true
            : false);
    const externalUrl = inferredExternalUrl;
    const status = this.parseEventStatus(body?.status);
    const detailSections = this.parseCmsDetailSectionsFromBody(body ?? {});
    const uploadedImages = await this.uploadArticleImageFiles(
      this.collectArticleImageFiles(files),
    );
    this.assertArticleImageCount(uploadedImages.length);
    if (!uploadedImages.length) {
      throw new BadRequestException('image is required');
    }
    if (externalUrl) {
      if (!url) {
        throw new BadRequestException('url is required when externalUrl is true');
      }
      if (!shortDescription) {
        throw new BadRequestException(
          'shortDescription is required when externalUrl is true',
        );
      }
    } else if (!description) {
      throw new BadRequestException('description is required');
    }

    const data = await this.adminService.createArticle({
      title,
      publisher,
      description: externalUrl ? '' : description,
      shortDescription: externalUrl ? shortDescription : '',
      date,
      images: uploadedImages,
      image: uploadedImages[0],
      url: externalUrl ? url : '',
      externalUrl,
      ...(detailSections.whatsInside !== undefined
        ? { whatsInside: detailSections.whatsInside }
        : {}),
      ...(detailSections.keyPoints !== undefined
        ? { keyPoints: detailSections.keyPoints }
        : {}),
      ...(detailSections.whoItsFor !== undefined
        ? { whoItsFor: detailSections.whoItsFor }
        : {}),
      ...(detailSections.tags !== undefined ? { tags: detailSections.tags } : {}),
      ...(status !== undefined ? { status } : {}),
    });
    return {
      message: 'Article created successfully',
      data: this.mapArticleResponse(data),
    };
  }

  @Patch('articles/:id/edit')
  @Permissions(PERMISSIONS.ARTICLES_UPDATE)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'image', maxCount: ARTICLE_MAX_IMAGES },
        { name: 'image[]', maxCount: ARTICLE_MAX_IMAGES },
        { name: 'images', maxCount: ARTICLE_MAX_IMAGES },
      ],
      adminArticleMemoryMulterOptions(),
    ),
  )
  @ApiOperation({
    summary: 'Edit article',
    description:
      `Edits article fields: title, publisher, date, images (max ${ARTICLE_MAX_IMAGES}; 1st = heading), externalUrl toggle, url/description/shortDescription, detail sections (whatsInside, keyPoints, whoItsFor, tags) and status. Pass existingImages as a JSON array of kept URLs and upload new files via image. If externalUrl=false, description is required and url is hidden. If externalUrl=true, url and shortDescription are required and full description is hidden. Array fields may be sent as JSON strings in multipart.`,
  })
  @ApiParam({ name: 'id', description: 'Article MongoDB _id' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        publisher: {
          type: 'string',
          description: 'Publisher / source name (plain text)',
          example: 'IGBC',
        },
        description: { type: 'string' },
        shortDescription: { type: 'string' },
        date: { type: 'string', example: '2026-05-05' },
        externalUrl: { type: 'boolean' },
        image: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          description: `Upload additional images (max ${ARTICLE_MAX_IMAGES} total with existingImages)`,
        },
        existingImages: {
          type: 'string',
          description: 'JSON array of existing image URLs to keep',
        },
        url: { type: 'string' },
        whatsInside: {
          type: 'string',
          description: `JSON array of strings (max ${ARTICLE_WHATS_INSIDE_MAX} items, ${ARTICLE_WHATS_INSIDE_ITEM_MAX} chars each)`,
        },
        keyPoints: {
          type: 'string',
          description: `JSON array of {heading, description} (max ${ARTICLE_KEY_POINTS_MAX})`,
        },
        whoItsFor: {
          type: 'string',
          description: `JSON array of strings (max ${ARTICLE_WHO_ITS_FOR_MAX} items)`,
        },
        tags: {
          type: 'string',
          description: `JSON array of strings (max ${ARTICLE_TAGS_MAX} items)`,
        },
        status: { type: 'string', enum: ['active', 'inactive'] },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Article updated successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 404, description: 'Article not found' })
  async editArticle(
    @Param('id') id: string,
    @Body() body: any,
    @UploadedFiles()
    files?: {
      image?: Express.Multer.File[];
      'image[]'?: Express.Multer.File[];
      images?: Express.Multer.File[];
    },
  ) {
    let date: Date | undefined = undefined;
    if (body?.date !== undefined && String(body.date).trim() !== '') {
      const rawDate = String(body.date).trim();
      date = /^\d{2}-\d{2}-\d{4}$/.test(rawDate)
        ? new Date(
            `${rawDate.slice(6, 10)}-${rawDate.slice(3, 5)}-${rawDate.slice(0, 2)}`,
          )
        : new Date(rawDate);
      if (Number.isNaN(date.getTime())) {
        throw new BadRequestException('Invalid date (expected ISO date/datetime)');
      }
    }

    const status = this.parseEventStatus(body?.status);
    const explicitExternalUrl = this.parseExternalUrlToggle(
      this.resolveExternalUrlRaw(body),
    );
    const detailSections = this.parseCmsDetailSectionsFromBody(body ?? {});
    const existingImages = this.parseJsonStringArrayField(
      body?.existingImages ?? body?.existing_images,
    );
    const uploadedImages = await this.uploadArticleImageFiles(
      this.collectArticleImageFiles(files),
    );
    const mergedImages =
      existingImages !== undefined || uploadedImages.length > 0
        ? [...(existingImages ?? []), ...uploadedImages]
        : undefined;
    if (mergedImages !== undefined) {
      this.assertArticleImageCount(mergedImages.length);
    }
    const description =
      body?.description !== undefined ? String(body.description).trim() : undefined;
    const shortDescription =
      body?.shortDescription !== undefined ||
      body?.short_description !== undefined ||
      body?.shortDesc !== undefined
        ? this.readArticleShortDescription(body)
        : undefined;
    const url = body?.url !== undefined ? String(body.url).trim() : undefined;
    const publisher =
      body?.publisher !== undefined
        ? String(body.publisher).trim()
        : undefined;
    const inferredExternalUrl =
      explicitExternalUrl ??
      (url !== undefined && description === undefined && shortDescription !== undefined
        ? true
        : description !== undefined && url === undefined
          ? false
          : shortDescription !== undefined && description === undefined
            ? true
            : undefined);
    const data = await this.adminService.updateArticle(id, {
      ...(body?.title !== undefined ? { title: body.title } : {}),
      ...(publisher !== undefined ? { publisher } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(shortDescription !== undefined ? { shortDescription } : {}),
      ...(date !== undefined ? { date } : {}),
      ...(url !== undefined ? { url } : {}),
      ...(inferredExternalUrl !== undefined ? { externalUrl: inferredExternalUrl } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(mergedImages !== undefined
        ? { images: mergedImages, image: mergedImages[0] }
        : {}),
      ...(detailSections.whatsInside !== undefined
        ? { whatsInside: detailSections.whatsInside }
        : {}),
      ...(detailSections.keyPoints !== undefined
        ? { keyPoints: detailSections.keyPoints }
        : {}),
      ...(detailSections.whoItsFor !== undefined
        ? { whoItsFor: detailSections.whoItsFor }
        : {}),
      ...(detailSections.tags !== undefined ? { tags: detailSections.tags } : {}),
    });
    return {
      message: 'Article updated successfully',
      data: this.mapArticleResponse(data),
    };
  }

  @Get(['articles/list', 'article/list'])
  @Permissions(PERMISSIONS.ARTICLES_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List articles',
    description:
      'Returns articles with title, publisher, description, date, image/images, url and active flag (newest first).',
  })
  @ApiResponse({ status: 200, description: 'Articles retrieved successfully' })
  async listArticles() {
    const data = (await this.adminService.listArticles()).map((a: any) => ({
      s_no: a.s_no,
      ...this.mapArticleResponse(a),
    }));
    return { message: 'Articles retrieved successfully', data };
  }

  @Get('articles/:id')
  @Permissions(PERMISSIONS.ARTICLES_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get article by id',
    description:
      'Returns one article for view/edit with title, publisher, description, date, image, url and active flag.',
  })
  @ApiParam({ name: 'id', description: 'Article MongoDB _id' })
  @ApiResponse({ status: 200, description: 'Article retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  @ApiResponse({ status: 404, description: 'Article not found' })
  async getArticleById(@Param('id') id: string) {
    const data = this.mapArticleResponse(await this.adminService.getArticleById(id));
    return { message: 'Article retrieved successfully', data };
  }

  @Patch('articles/:id/status')
  @Permissions(PERMISSIONS.ARTICLES_STATUS)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Set/toggle article status',
    description:
      'Sets article status to active/inactive. If body status is omitted, backend toggles current status.',
  })
  @ApiParam({ name: 'id', description: 'Article MongoDB _id' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['active', 'inactive'] },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Article status updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid id/status' })
  @ApiResponse({ status: 404, description: 'Article not found' })
  async updateArticleStatus(
    @Param('id') id: string,
    @Body() body: { status?: string },
  ) {
    const status = this.parseEventStatus(body?.status);
    const data = await this.adminService.setOrToggleArticleStatus(id, status);
    return { message: 'Article status updated successfully', data };
  }

  @Delete('articles/:id/delete')
  @Permissions(PERMISSIONS.ARTICLES_DELETE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete article',
    description:
      'Soft-deletes an article by id (`isDeleted` / `deletedAt`). This is an alias route for frontend convenience.',
  })
  @ApiParam({ name: 'id', description: 'Article MongoDB _id' })
  @ApiResponse({ status: 200, description: 'Article deleted successfully' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  @ApiResponse({ status: 404, description: 'Article not found' })
  async deleteArticleAlias(@Param('id') id: string) {
    const data = await this.adminService.deleteArticle(id);
    return { message: 'Article deleted successfully', data };
  }

  @Delete('articles/:id')
  @Permissions(PERMISSIONS.ARTICLES_DELETE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete article',
    description:
      'Soft-deletes an article by id. Same behavior as DELETE /admin/articles/:id/delete.',
  })
  @ApiParam({ name: 'id', description: 'Article MongoDB _id' })
  @ApiResponse({ status: 200, description: 'Article deleted successfully' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  @ApiResponse({ status: 404, description: 'Article not found' })
  async deleteArticle(@Param('id') id: string) {
    const data = await this.adminService.deleteArticle(id);
    return { message: 'Article deleted successfully', data };
  }

  @Get('events/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get event by id (for edit/view)',
    description:
      'Fetches one event with all fields needed to pre-fill the edit form. Accepts MongoDB _id or numeric eventId.',
  })
  @ApiParam({ name: 'id', description: 'MongoDB _id OR numeric eventId' })
  @ApiResponse({ status: 200, description: 'Event retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  @Public()
  async getEventById(@Param('id') id: string) {
    const data = await this.adminService.getEventById(id, 'event');
    return { message: 'Event retrieved successfully', data };
  }

  @Delete('events/:id')
  @Permissions(PERMISSIONS.EVENTS_DELETE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete event',
    description:
      'Soft-deletes an event (`isDeleted` / `deletedAt`). `id` can be MongoDB _id or numeric eventId.',
  })
  @ApiParam({ name: 'id', description: 'MongoDB _id OR numeric eventId' })
  @ApiResponse({ status: 200, description: 'Event deleted successfully' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async deleteEvent(@Param('id') id: string) {
    const data = await this.adminService.deleteEvent(id, 'event');
    return { message: 'Event deleted successfully', data };
  }

  @Delete('gallery/:id')
  @Permissions(PERMISSIONS.GALLERY_DELETE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete gallery item',
    description:
      'Soft-deletes a gallery item (`isDeleted` / `deletedAt`). `id` can be MongoDB _id or numeric galleryId.',
  })
  @ApiParam({ name: 'id', description: 'MongoDB _id OR numeric eventId' })
  @ApiResponse({ status: 200, description: 'Gallery item deleted successfully' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  @ApiResponse({ status: 404, description: 'Gallery item not found' })
  async deleteGallery(@Param('id') id: string) {
    const data = await this.galleryService.deleteGallery(id);
    return { message: 'Gallery item deleted successfully', data };
  }

  @Delete('gallery/:id/delete')
  @Permissions(PERMISSIONS.GALLERY_DELETE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete gallery item (alias)',
    description:
      'Alias of DELETE /admin/gallery/:id for frontend convenience.',
  })
  @ApiParam({ name: 'id', description: 'MongoDB _id OR numeric eventId' })
  @ApiResponse({ status: 200, description: 'Gallery item deleted successfully' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  @ApiResponse({ status: 404, description: 'Gallery item not found' })
  async deleteGalleryAlias(@Param('id') id: string) {
    const data = await this.galleryService.deleteGallery(id);
    return { message: 'Gallery item deleted successfully', data };
  }

  @Post('manufacturer/reply')
  @Permissions(PERMISSIONS.INQUIRIES_REPLY)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reply to customer (email)',
    description:
      'Sends an email to the customer. Requires email, userMessage, replyMessage.',
  })
  @ApiBody({ type: ManufacturerReplyDto })
  @ApiResponse({ status: 200, description: 'Reply email sent successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async replyToCustomer(@Body() dto: ManufacturerReplyDto) {
    const data = await this.adminService.replyToCustomerViaManufacturer(dto);
    return { message: 'Reply email sent successfully', data };
  }

  @Post('contact/:id/reply')
  @Permissions(PERMISSIONS.INQUIRIES_REPLY)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reply to contact message (store history)',
    description:
      'Sends reply email to the contact message email, and stores only the admin reply history linked to contact message id.',
  })
  @ApiParam({ name: 'id', description: 'Contact message MongoDB id' })
  @ApiBody({ type: ContactReplyDto })
  @ApiResponse({ status: 200, description: 'Reply sent and stored' })
  @ApiResponse({ status: 400, description: 'Validation error / invalid id' })
  @ApiResponse({ status: 404, description: 'Contact message not found' })
  async replyToContact(@Param('id') id: string, @Body() dto: ContactReplyDto) {
    const data = await this.adminService.sendContactReply(id, dto.replyMessage);
    return { message: 'Reply sent successfully', data };
  }

  @Get('contact/:id/replies')
  @Permissions(PERMISSIONS.INQUIRIES_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get contact reply history',
    description:
      'Returns stored admin reply history for a given contact message id.',
  })
  @ApiParam({ name: 'id', description: 'Contact message MongoDB id' })
  @ApiResponse({ status: 200, description: 'Reply history' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  async getContactReplies(@Param('id') id: string) {
    const data = await this.adminService.getContactReplyHistory(id);
    return { message: 'Reply history retrieved successfully', data };
  }

  @Get('notifications')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate')
  @AllowAuthenticatedAdminPortalUser()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List admin in-app notifications',
    description:
      'Admin bell feed (`notifications` collection). Optional time-range: all, today, week, 30d, 90d. Use PATCH `.../:id/seen` to mark read (`id` = MongoDB _id).',
  })
  @ApiQuery({
    name: 'range',
    required: false,
    enum: ['all', 'today', 'week', '30d', '90d'],
  })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({
    name: 'seen',
    required: false,
    type: Boolean,
    description: 'Optional: true = read only, false = unread only',
  })
  @ApiResponse({
    status: 200,
    description:
      'Notifications list with pagination and root unreadCount (unread within range filter)',
  })
  async listNotifications(@Query() query: ListNotificationsQueryDto) {
    const result = await this.adminService.listNotifications(query);
    return {
      message: 'Notifications retrieved successfully',
      data: result.data,
      totalCount: result.totalCount,
      unreadCount: result.unreadCount,
      currentPage: result.currentPage,
      totalPages: result.totalPages,
    };
  }

  @Patch('notifications/seen-all')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate')
  @AllowAuthenticatedAdminPortalUser()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mark all admin notifications as seen',
    description:
      'Sets seen=true on all unread rows in the admin feed. Returns markedCount.',
  })
  @ApiResponse({ status: 200, description: 'All notifications marked as seen' })
  async markAllNotificationsSeen() {
    const result = await this.adminService.markAllNotificationsSeen();
    return {
      message: 'All notifications marked as seen',
      success: result.success,
      markedCount: result.markedCount,
    };
  }

  @Patch('notifications/:id/seen')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate')
  @AllowAuthenticatedAdminPortalUser()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark an admin notification as seen' })
  @ApiParam({
    name: 'id',
    description: 'Notification MongoDB _id (24-char hex)',
    example: '674a1b2c3d4e5f6789012345',
  })
  @ApiResponse({ status: 200, description: 'Notification marked as seen' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  @ApiResponse({ status: 404, description: 'Notification not found' })
  async markNotificationSeen(@Param('id') id: string) {
    const result = await this.adminService.markNotificationSeen(id);
    return {
      message: 'Notification marked as seen',
      success: result.success,
      id: result.id,
      seen: result.seen,
    };
  }

  @Post('banner/delete')
  @Permissions(PERMISSIONS.BANNERS_DELETE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete banner',
    description:
      'Soft-deletes a banner by id (`isDeleted` / `deletedAt`). The banner must belong to the logged-in vendor. Same pattern as **team-member/delete** (JSON body).',
  })
  @ApiBody({ type: DeleteBannerDto })
  @ApiResponse({ status: 200, description: 'Banner deleted successfully' })
  @ApiResponse({ status: 404, description: 'Banner not found' })
  async deleteBannerPost(
    @CurrentUser() user: { vendorId: string },
    @Body() body: DeleteBannerDto,
  ) {
    return this.executeBannerDelete(user, body);
  }

  @Delete('banner/delete')
  @Permissions(PERMISSIONS.BANNERS_DELETE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete banner',
    description:
      'Same as **POST /admin/banner/delete** — JSON body `{ "id": "..." }`.',
  })
  @ApiBody({ type: DeleteBannerDto })
  @ApiResponse({ status: 200, description: 'Banner deleted successfully' })
  @ApiResponse({ status: 404, description: 'Banner not found' })
  async deleteBannerDelete(
    @CurrentUser() user: { vendorId: string },
    @Body() body: DeleteBannerDto,
  ) {
    return this.executeBannerDelete(user, body);
  }

  private async executeBannerDelete(
    user: BannerAuthUser,
    body: DeleteBannerDto,
  ) {
    const vendorScope = resolveBannerVendorScope(user);
    const data = await this.adminService.deleteBanner(vendorScope, body.id);
    return { message: 'Banner deleted successfully', data };
  }

  @Get('banner/:id')
  @Permissions(PERMISSIONS.BANNERS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get banner by id',
    description:
      'Returns one banner for the **View Banner** modal: **imageUrl**, **imageSource** (`binary_upload` vs `manual_url`), **title**, **sequenceNumber**, and **description**. Vendor-scoped.',
  })
  @ApiParam({ name: 'id', description: 'Banner MongoDB id' })
  @ApiResponse({ status: 200, description: 'Banner details' })
  @ApiResponse({ status: 404, description: 'Banner not found' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  async getBannerById(
    @CurrentUser() user: BannerAuthUser,
    @Param('id') id: string,
  ) {
    const vendorScope = resolveBannerVendorScope(user);
    const data = await this.adminService.getBannerById(vendorScope, id);
    return { message: 'Banner retrieved successfully', data };
  }

  @Patch('banner/:id/status')
  @Permissions(PERMISSIONS.BANNERS_STATUS)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Set/toggle banner status',
    description:
      'Sets a banner **status** to **active/inactive** (1/0). If body `status` is omitted, backend toggles current state. Vendor-scoped.',
  })
  @ApiParam({ name: 'id', description: 'Banner MongoDB id' })
  @ApiBody({ type: UpdateBannerStatusDto })
  @ApiResponse({
    status: 200,
    description: 'Banner status updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Banner not found' })
  @ApiResponse({ status: 400, description: 'Invalid id/status' })
  async updateBannerStatus(
    @CurrentUser() user: BannerAuthUser,
    @Param('id') id: string,
    @Body() body: UpdateBannerStatusDto,
  ) {
    const vendorScope = resolveBannerVendorScope(user);
    const data = await this.adminService.setOrToggleBannerStatus(
      vendorScope,
      id,
      body?.status,
    );
    return { message: 'Banner status updated successfully', data };
  }

  @Post('team-member/create')
  @Permissions(PERMISSIONS.TEAM_MEMBERS_ADD)
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(teamMemberImageInterceptor)
  @ApiOperation({
    summary: 'Create team member',
    description:
      'Use **Authorize** (Bearer) as usual. Swagger sometimes drops `Authorization` on multipart uploads — then send the same JWT via **x-access-token** header or **access_token** query param. ' +
      '**businessVertical** is required and must be one of: Building Products, Industrial Products, Consumer Products, Facility Services. ' +
      '**Sectors** multiselect — fixed options only (GET **/admin/team-member/sector-options**): Building, Industries, Consumer Products, Facility Services. Send **sectors** as JSON array of names or ids 1–4, **sectors[]**, **sector_ids**, etc. Category fields are not accepted.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiHeader({
    name: 'x-access-token',
    required: false,
    description:
      'Raw JWT if Bearer header is not sent (multipart / Swagger workaround)',
  })
  @ApiQuery({
    name: 'access_token',
    required: false,
    description: 'Raw JWT query fallback for multipart / Swagger',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        designation: { type: 'string' },
        email: { type: 'string' },
        mobile: { type: 'string' },
        displayOrder: { type: 'number', minimum: 1 },
        businessVertical: {
          type: 'string',
          enum: [...BUSINESS_VERTICALS],
        },
        image: { type: 'string', format: 'binary' },
        facebookUrl: { type: 'string' },
        twitterUrl: { type: 'string' },
        linkedinUrl: { type: 'string' },
        roleId: { type: 'string', description: 'Legacy single role id' },
        roleIds: {
          oneOf: [
            { type: 'array', items: { type: 'string' } },
            { type: 'string', description: 'JSON string array' },
          ],
        },
        'roleIds[]': {
          type: 'array',
          items: { type: 'string' },
          description: 'Repeated multipart fields for role ids',
        },
        sectors: {
          oneOf: [
            {
              type: 'array',
              items: {
                oneOf: [{ type: 'integer' }, { type: 'string' }],
              },
            },
            {
              type: 'string',
              description:
                'JSON array of sector names or ids, e.g. ["Building","Industries"] or [1,2]',
            },
          ],
          description:
            'Multiselect: Building, Industries, Consumer Products, Facility Services',
        },
        sector: {
          oneOf: [{ type: 'integer' }, { type: 'string' }],
          description: 'Legacy single sector id',
        },
        'sectors[]': {
          type: 'array',
          items: { type: 'integer' },
          description: 'Repeated multipart sector id fields',
        },
        sector_ids: {
          oneOf: [
            { type: 'array', items: { type: 'integer' } },
            { type: 'string' },
          ],
        },
        sectorIds: {
          type: 'string',
          description: 'JSON array string of sector ids',
        },
      },
      required: ['name', 'email', 'mobile', 'businessVertical'],
    },
  })
  @ApiResponse({ status: 201, description: 'Team member created successfully' })
  @ApiResponse({ status: 409, description: 'Email or mobile already exists' })
  async createTeamMember(
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const parsedCreateDisplayOrder =
      body.displayOrder === undefined ||
      body.displayOrder === null ||
      String(body.displayOrder).trim() === ''
        ? undefined
        : Number.parseInt(String(body.displayOrder), 10);

    const normalizedRoleIds = this.normalizeTeamMemberRoleIds(body);
    if (hasExplicitCategoryIdFields(body)) {
      throw new BadRequestException(
        'Category fields are no longer accepted. Send **sectors** only (numeric ids from GET /api/sectors).',
      );
    }
    const mergedSectorIds = mergeTeamMemberSectorIdsFromFormObject(body);
    const dto = plainToClass(CreateTeamMemberDto, {
      name: body.name,
      designation: body.designation,
      email: body.email,
      mobile: body.mobile,
      displayOrder: parsedCreateDisplayOrder,
      businessVertical: this.resolveBusinessVerticalInput(body),
      facebookUrl: body.facebookUrl,
      twitterUrl: body.twitterUrl,
      linkedinUrl: body.linkedinUrl,
      roleId: normalizedRoleIds[0],
      showOnWebsite: body.showOnWebsite ?? body.show_on_website,
    });

    const errors = await validate(dto);
    if (errors.length > 0) {
      const errorMessages = errors
        .map((error) => Object.values(error.constraints || {}))
        .flat();
      throw new BadRequestException(errorMessages.join(', '));
    }

    const imagePath = file
      ? (await uploadFile(file, 'team-members')).fileUrl
      : undefined;
    const teamMember = await this.adminService.createTeamMember({
      name: dto.name,
      designation: dto.designation,
      email: dto.email,
      mobile: dto.mobile,
      displayOrder: dto.displayOrder,
      businessVertical: dto.businessVertical,
      imagePath,
      facebookUrl: dto.facebookUrl,
      twitterUrl: dto.twitterUrl,
      linkedinUrl: dto.linkedinUrl,
      roleId: dto.roleId,
      roleIds: normalizedRoleIds,
      sector_ids: mergedSectorIds,
      showOnWebsite: dto.showOnWebsite,
    });

    return { message: 'Team member created successfully', data: teamMember };
  }

  @TeamMemberEditDocs()
  @Post('team-member/edit')
  @Permissions(PERMISSIONS.TEAM_MEMBERS_UPDATE)
  async editTeamMemberPost(
    @CurrentUser() user: { vendorId: string },
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.executeTeamMemberEdit(user, body, file);
  }

  @TeamMemberEditDocs()
  @Patch('team-member/edit')
  @Permissions(PERMISSIONS.TEAM_MEMBERS_UPDATE)
  async editTeamMemberPatch(
    @CurrentUser() user: { vendorId: string },
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.executeTeamMemberEdit(user, body, file);
  }

  private async executeTeamMemberEdit(
    user: { vendorId: string },
    body: any,
    file?: Express.Multer.File,
  ) {
    const parsedEditDisplayOrder =
      body.displayOrder === undefined ||
      body.displayOrder === null ||
      String(body.displayOrder).trim() === ''
        ? undefined
        : Number.parseInt(String(body.displayOrder), 10);

    const normalizedRoleIds = this.normalizeTeamMemberRoleIds(body);
    if (hasExplicitCategoryIdFields(body)) {
      throw new BadRequestException(
        'Category fields are no longer accepted. Send **sectors** only (numeric ids from GET /api/sectors).',
      );
    }
    const explicitSectors = hasExplicitTeamMemberSectorFields(body);
    const mergedSectorIds = mergeTeamMemberSectorIdsFromFormObject(body);
    const dto = plainToClass(EditTeamMemberDto, {
      id: body.id,
      name: body.name,
      designation: body.designation,
      email: body.email,
      mobile: body.mobile,
      displayOrder: parsedEditDisplayOrder,
      businessVertical: this.resolveBusinessVerticalInput(body),
      facebookUrl: body.facebookUrl,
      twitterUrl: body.twitterUrl,
      linkedinUrl: body.linkedinUrl,
      roleId: body.roleId,
      showOnWebsite: body.showOnWebsite ?? body.show_on_website,
    });

    const errors = await validate(dto);
    if (errors.length > 0) {
      const errorMessages = errors
        .map((error) => Object.values(error.constraints || {}))
        .flat();
      throw new BadRequestException(errorMessages.join(', '));
    }

    const imagePath = file
      ? (await uploadFile(file, 'team-members')).fileUrl
      : undefined;
    const teamMember = await this.adminService.updateTeamMember({
      id: dto.id,
      name: dto.name,
      designation: dto.designation,
      email: dto.email,
      mobile: dto.mobile,
      displayOrder: dto.displayOrder,
      businessVertical: dto.businessVertical,
      imagePath,
      facebookUrl: dto.facebookUrl,
      twitterUrl: dto.twitterUrl,
      linkedinUrl: dto.linkedinUrl,
      roleId: dto.roleId,
      roleIds: normalizedRoleIds,
      sector_ids: explicitSectors ? mergedSectorIds : undefined,
      showOnWebsite: dto.showOnWebsite,
    });

    return { message: 'Team member updated successfully', data: teamMember };
  }

  @Post('team-member/delete')
  @Permissions(PERMISSIONS.TEAM_MEMBERS_DELETE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete team member (soft delete)',
    description:
      'Sets team member **status** to **2** (removed from list). Same behaviour as partner delete. **POST** or **DELETE** with JSON body `{ "id": "..." }`.',
  })
  @ApiBody({ type: DeleteTeamMemberDto })
  @ApiResponse({ status: 200, description: 'Team member deleted successfully' })
  @ApiResponse({ status: 404, description: 'Team member not found' })
  async deleteTeamMemberPost(
    @CurrentUser() user: { vendorId: string },
    @Body() body: DeleteTeamMemberDto,
  ) {
    return this.executeTeamMemberDelete(user, body);
  }

  @Delete('team-member/delete')
  @Permissions(PERMISSIONS.TEAM_MEMBERS_DELETE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete team member (soft delete)',
    description:
      'Same as POST **/admin/team-member/delete** — JSON body `{ "id": "..." }`.',
  })
  @ApiBody({ type: DeleteTeamMemberDto })
  @ApiResponse({ status: 200, description: 'Team member deleted successfully' })
  @ApiResponse({ status: 404, description: 'Team member not found' })
  async deleteTeamMemberDelete(
    @CurrentUser() user: { vendorId: string },
    @Body() body: DeleteTeamMemberDto,
  ) {
    return this.executeTeamMemberDelete(user, body);
  }

  private async executeTeamMemberDelete(
    user: { vendorId: string },
    body: DeleteTeamMemberDto,
  ) {
    const data = await this.adminService.deleteTeamMember(
      user?.vendorId ?? '',
      body.id,
    );
    return { message: 'Team member deleted successfully', data };
  }

  @Get('newsletter/list')
  @Permissions(PERMISSIONS.SUBSCRIBERS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List newsletter subscribers (admin)',
    description:
      'Returns website newsletter subscriptions for the admin subscribers table. Reads directly from MongoDB.',
  })
  @ApiResponse({ status: 200, description: 'Subscribers retrieved successfully' })
  async listNewsletterSubscribers() {
    const data = await this.adminService.listNewsletterSubscribers();
    return {
      message:
        data.length > 0
          ? 'Subscribers retrieved successfully'
          : 'No subscriptions found',
      data,
    };
  }

  @Post('newsletter/delete')
  @Permissions(PERMISSIONS.SUBSCRIBERS_UPDATE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete newsletter subscriber',
    description:
      'Soft-deletes a newsletter subscriber by id (MongoDB _id). JSON body: `{ "id": "..." }`.',
  })
  @ApiBody({ type: DeleteNewsletterSubscriberDto })
  @ApiResponse({ status: 200, description: 'Subscriber deleted successfully' })
  @ApiResponse({ status: 400, description: 'Invalid id / validation error' })
  @ApiResponse({ status: 404, description: 'Subscriber not found' })
  async deleteNewsletterSubscriberPost(
    @Body() body: DeleteNewsletterSubscriberDto,
  ) {
    const data = await this.adminService.deleteNewsletterSubscriber(body.id);
    return { message: 'Subscriber deleted successfully', data };
  }

  @Delete('newsletter/delete')
  @Permissions(PERMISSIONS.SUBSCRIBERS_UPDATE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete newsletter subscriber',
    description:
      'Same as **POST /admin/newsletter/delete** — JSON body `{ "id": "..." }`.',
  })
  @ApiBody({ type: DeleteNewsletterSubscriberDto })
  @ApiResponse({ status: 200, description: 'Subscriber deleted successfully' })
  @ApiResponse({ status: 400, description: 'Invalid id / validation error' })
  @ApiResponse({ status: 404, description: 'Subscriber not found' })
  async deleteNewsletterSubscriberDelete(
    @Body() body: DeleteNewsletterSubscriberDto,
  ) {
    const data = await this.adminService.deleteNewsletterSubscriber(body.id);
    return { message: 'Subscriber deleted successfully', data };
  }

  @Post('newsletter/status')
  @Permissions(PERMISSIONS.SUBSCRIBERS_UPDATE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Set/toggle newsletter subscriber status',
    description:
      'For subscribers list toggle. If `status` is omitted, backend toggles current status. Accepts MongoDB _id or S.No as `id`.',
  })
  @ApiBody({ type: UpdateNewsletterSubscriberStatusDto })
  @ApiResponse({
    status: 200,
    description: 'Subscriber status updated successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid id/status' })
  @ApiResponse({ status: 404, description: 'Subscriber not found' })
  async setNewsletterSubscriberStatusPost(
    @Body() body: UpdateNewsletterSubscriberStatusDto,
  ) {
    const data = await this.adminService.setOrToggleNewsletterSubscriberStatus(
      body.id,
      body.status,
    );
    return { message: 'Subscriber status updated successfully', data };
  }

  @Patch('newsletter/status')
  @Permissions(PERMISSIONS.SUBSCRIBERS_UPDATE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Set/toggle newsletter subscriber status',
    description:
      'Same as **POST /admin/newsletter/status** — JSON body `{ "id": "...", "status"?: "active|inactive" }`.',
  })
  @ApiBody({ type: UpdateNewsletterSubscriberStatusDto })
  @ApiResponse({
    status: 200,
    description: 'Subscriber status updated successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid id/status' })
  @ApiResponse({ status: 404, description: 'Subscriber not found' })
  async setNewsletterSubscriberStatusPatch(
    @Body() body: UpdateNewsletterSubscriberStatusDto,
  ) {
    const data = await this.adminService.setOrToggleNewsletterSubscriberStatus(
      body.id,
      body.status,
    );
    return { message: 'Subscriber status updated successfully', data };
  }

  @Patch('newsletter/:id/status')
  @Permissions(PERMISSIONS.SUBSCRIBERS_UPDATE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Set/toggle newsletter subscriber status (param)',
    description:
      'Alternative form: pass id in URL. Optional body `{ "status"?: "active|inactive" }`. If status omitted, toggles.',
  })
  @ApiParam({ name: 'id', description: 'Mongo _id or S.No (1-based)' })
  @ApiResponse({
    status: 200,
    description: 'Subscriber status updated successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid id/status' })
  @ApiResponse({ status: 404, description: 'Subscriber not found' })
  async setNewsletterSubscriberStatusParam(
    @Param('id') id: string,
    @Body() body: { status?: string },
  ) {
    const data = await this.adminService.setOrToggleNewsletterSubscriberStatus(
      id,
      body?.status,
    );
    return { message: 'Subscriber status updated successfully', data };
  }

  @Get('team-member/sector-options')
  @Permissions(PERMISSIONS.TEAM_MEMBERS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Fixed team member sector options',
    description:
      'Returns the four allowed CMS team-member sectors for multiselect (not from GET /api/sectors): Building, Industries, Consumer Products, Facility Services.',
  })
  @ApiResponse({
    status: 200,
    schema: {
      type: 'object',
      properties: {
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'number', example: 1 },
              name: { type: 'string', example: 'Building' },
            },
          },
        },
      },
    },
  })
  listTeamMemberSectorOptions() {
    return this.adminService.listTeamMemberSectorOptions();
  }

  @Get('team-member/list')
  @Permissions(PERMISSIONS.TEAM_MEMBERS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List team members',
    description:
      'Returns global team members dataset for admin panel: serial number, name, designation, email, mobile, displayOrder, businessVertical, active flag, and id for actions. Excludes soft-deleted members (status 2). Sorted by displayOrder ascending.',
  })
  @ApiResponse({
    status: 200,
    description: 'Team member list',
    schema: {
      type: 'object',
      properties: {
        message: {
          type: 'string',
          example: 'Team members retrieved successfully',
        },
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              s_no: { type: 'number', example: 1 },
              id: { type: 'string' },
              name: { type: 'string' },
              designation: { type: 'string' },
              email: { type: 'string' },
              mobile: { type: 'string' },
              displayOrder: { type: 'number', example: 1 },
              businessVertical: {
                type: 'string',
                example: 'building products',
                enum: [...BUSINESS_VERTICALS],
              },
              business_vertical: { type: 'string', example: 'building products' },
              is_active: { type: 'boolean' },
            },
          },
        },
      },
    },
  })
  async listTeamMembers(
    @CurrentUser() user: { vendorId: string },
    @Query() query: ListTeamMembersQueryDto,
  ) {
    return this.executeListTeamMembers(user, query);
  }

  @Get('team-members/list')
  @Permissions(PERMISSIONS.TEAM_MEMBERS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List team members (filters + pagination)',
    description:
      'Supports filters (status, designation) and pagination (page, limit). Uses global team-members dataset and displayOrder sorting.',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'active | inactive',
  })
  @ApiQuery({
    name: 'designation',
    required: false,
    description: 'Exact designation match (case-insensitive)',
  })
  @ApiQuery({ name: 'page', required: false, description: 'Default 1' })
  @ApiQuery({ name: 'limit', required: false, description: 'Default 10' })
  async listTeamMembersPaginated(
    @CurrentUser() user: { vendorId: string },
    @Query() query: ListTeamMembersQueryDto,
  ) {
    return this.executeListTeamMembers(user, query);
  }

  private async executeListTeamMembers(
    user: { vendorId: string },
    query: ListTeamMembersQueryDto,
  ) {
    const result = await this.adminService.listTeamMembersPaginated(
      user?.vendorId ?? '',
      query,
    );
    return {
      message: 'Team members retrieved successfully',
      data: result.data,
      displayOrderMax: result.displayOrderMax,
      totalCount: result.totalCount,
      currentPage: result.currentPage,
      totalPages: result.totalPages,
    };
  }

  @Get('contact/list')
  @Permissions(PERMISSIONS.INQUIRIES_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List contact messages',
    description:
      'Returns website contact form submissions for the admin panel table: S.No, Name, Email, Phone No, plus id for actions. Newest first.',
  })
  @ApiResponse({
    status: 200,
    description: 'Contact messages list',
    schema: {
      type: 'object',
      properties: {
        message: {
          type: 'string',
          example: 'Contact messages retrieved successfully',
        },
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              s_no: { type: 'number', example: 1 },
              id: { type: 'string' },
              name: { type: 'string' },
              email: { type: 'string' },
              phoneNo: { type: 'string' },
              message: { type: 'string' },
              createdAt: { type: 'string', format: 'date-time' },
            },
          },
        },
      },
    },
  })
  async listContactMessages() {
    const data = await this.adminService.listContactMessages();
    return { message: 'Contact messages retrieved successfully', data };
  }

  @Get('contact/:id/view')
  @Permissions(PERMISSIONS.INQUIRIES_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'View contact message',
    description:
      'Returns one contact message for admin view: name, email, phone, subject, message.',
  })
  @ApiParam({
    name: 'id',
    description: 'Contact message MongoDB id (from list)',
  })
  @ApiResponse({ status: 200, description: 'Contact message details' })
  @ApiResponse({ status: 404, description: 'Contact message not found' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  async viewContactMessage(@Param('id') id: string) {
    const data = await this.adminService.getContactMessageById(id);
    return { message: 'Contact message retrieved successfully', data };
  }

  @Patch('contact/:id/acknowledge')
  @Permissions(PERMISSIONS.INQUIRIES_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Acknowledge contact enquiry (one-way)',
    description:
      'Marks a contact enquiry as acknowledged. Already-acknowledged rows are left unchanged. Stores isAcknowledged, acknowledgedAt, and acknowledgedBy.',
  })
  @ApiParam({
    name: 'id',
    description: 'Contact message MongoDB id (from list)',
  })
  @ApiResponse({ status: 200, description: 'Contact enquiry acknowledged' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  @ApiResponse({ status: 404, description: 'Contact message not found' })
  async acknowledgeContactMessage(
    @Param('id') id: string,
    @CurrentUser() user: { userId?: string; vendorId?: string },
  ) {
    const adminUserId = String(user?.userId ?? user?.vendorId ?? '').trim();
    const data = await this.adminService.acknowledgeInquiry(
      id,
      'contact',
      adminUserId,
    );
    return { message: 'Contact enquiry acknowledged successfully', data };
  }

  @Get('product-inquiry/list')
  @Permissions(PERMISSIONS.INQUIRIES_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'List product inquiries',
    description:
      'Returns ecolabelled product inquiry submissions for the admin panel with resolved manufacturerName, categoryName, productName, urnNumber, and eoiNo.',
  })
  async listProductInquiries() {
    const data = await this.adminService.listProductInquiries();
    return { message: 'Product inquiries retrieved successfully', data };
  }

  @Get('product-inquiry/:id/view')
  @Permissions(PERMISSIONS.INQUIRIES_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'View product inquiry',
    description:
      'Returns one product inquiry with manufacturer, product, category, and URN details.',
  })
  async viewProductInquiry(@Param('id') id: string) {
    const data = await this.adminService.getProductInquiryById(id);
    return { message: 'Product inquiry retrieved successfully', data };
  }

  @Patch('product-inquiry/:id/acknowledge')
  @Permissions(PERMISSIONS.INQUIRIES_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Acknowledge product enquiry (one-way)',
    description:
      'Marks a product enquiry as acknowledged. Already-acknowledged rows are left unchanged. Stores isAcknowledged, acknowledgedAt, and acknowledgedBy.',
  })
  @ApiParam({
    name: 'id',
    description: 'Product inquiry MongoDB id (from list)',
  })
  @ApiResponse({ status: 200, description: 'Product enquiry acknowledged' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  @ApiResponse({ status: 404, description: 'Product inquiry not found' })
  async acknowledgeProductInquiry(
    @Param('id') id: string,
    @CurrentUser() user: { userId?: string; vendorId?: string },
  ) {
    const adminUserId = String(user?.userId ?? user?.vendorId ?? '').trim();
    const data = await this.adminService.acknowledgeInquiry(
      id,
      'product',
      adminUserId,
    );
    return { message: 'Product enquiry acknowledged successfully', data };
  }

  @Post('contact/delete')
  @Permissions(PERMISSIONS.INQUIRIES_DELETE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete contact message',
    description:
      'Soft-deletes a contact message by id. JSON body: `{ "id": "..." }`.',
  })
  @ApiBody({ type: DeleteContactMessageDto })
  @ApiResponse({
    status: 200,
    description: 'Contact message deleted successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid id / validation error' })
  @ApiResponse({ status: 404, description: 'Contact message not found' })
  async deleteContactMessagePost(@Body() body: DeleteContactMessageDto) {
    const data = await this.adminService.deleteContactMessage(body.id);
    return { message: 'Contact message deleted successfully', data };
  }

  @Delete('contact/delete')
  @Permissions(PERMISSIONS.INQUIRIES_DELETE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete contact message',
    description:
      'Same as **POST /admin/contact/delete** — JSON body `{ "id": "..." }`.',
  })
  @ApiBody({ type: DeleteContactMessageDto })
  @ApiResponse({
    status: 200,
    description: 'Contact message deleted successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid id / validation error' })
  @ApiResponse({ status: 404, description: 'Contact message not found' })
  async deleteContactMessageDelete(@Body() body: DeleteContactMessageDto) {
    const data = await this.adminService.deleteContactMessage(body.id);
    return { message: 'Contact message deleted successfully', data };
  }

  @Get('team-member/search/by-name')
  @Permissions(PERMISSIONS.TEAM_MEMBERS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Search team members by name',
    description:
      'Case-insensitive partial match on **name** (global, non-deleted team members). Response shape matches **GET /admin/team-member/list**.',
  })
  @ApiQuery({
    name: 'name',
    required: true,
    description: 'Substring to match against team member name',
    example: 'Priya',
  })
  @ApiResponse({
    status: 200,
    description: 'Search results (may be empty array)',
  })
  @ApiResponse({ status: 400, description: 'Missing or empty name' })
  async searchTeamMembersByName(
    @CurrentUser() user: { vendorId: string },
    @Query('name') name: string,
  ) {
    const trimmed = name?.trim();
    if (!trimmed) {
      throw new BadRequestException('Query parameter "name" is required');
    }
    const data = await this.adminService.searchTeamMembers(user?.vendorId ?? '', {
      name: trimmed,
    });
    return { message: 'Team members search completed successfully', data };
  }

  @Get('team-member/search/by-email')
  @Permissions(PERMISSIONS.TEAM_MEMBERS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Search team members by email',
    description:
      'Case-insensitive partial match on **email** (global, non-deleted team members). Response shape matches **GET /admin/team-member/list**.',
  })
  @ApiQuery({
    name: 'email',
    required: true,
    description: 'Substring to match against team member email',
    example: 'greenpro',
  })
  @ApiResponse({
    status: 200,
    description: 'Search results (may be empty array)',
  })
  @ApiResponse({ status: 400, description: 'Missing or empty email' })
  async searchTeamMembersByEmail(
    @CurrentUser() user: { vendorId: string },
    @Query('email') email: string,
  ) {
    const trimmed = email?.trim();
    if (!trimmed) {
      throw new BadRequestException('Query parameter "email" is required');
    }
    const data = await this.adminService.searchTeamMembers(user?.vendorId ?? '', {
      email: trimmed,
    });
    return { message: 'Team members search completed successfully', data };
  }

  @Get('team-member/search')
  @Permissions(PERMISSIONS.TEAM_MEMBERS_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Search team members by name and/or email',
    description:
      'Optional **name** and **email** query params (case-insensitive partial match). At least one is required. If both are sent, both must match (**AND**). Same response shape as the team member list.',
  })
  @ApiQuery({
    name: 'name',
    required: false,
    description: 'Substring to match against name',
  })
  @ApiQuery({
    name: 'email',
    required: false,
    description: 'Substring to match against email',
  })
  @ApiResponse({
    status: 200,
    description: 'Search results (may be empty array)',
  })
  @ApiResponse({ status: 400, description: 'Neither name nor email provided' })
  async searchTeamMembers(
    @CurrentUser() user: { vendorId: string },
    @Query('name') name?: string,
    @Query('email') email?: string,
  ) {
    const data = await this.adminService.searchTeamMembers(user?.vendorId ?? '', {
      name: name?.trim() || undefined,
      email: email?.trim() || undefined,
    });
    return { message: 'Team members search completed successfully', data };
  }

  @Get('team-member/:id')
  @AnyPermissions(
    PERMISSIONS.TEAM_MEMBERS_VIEW,
    PERMISSIONS.TEAM_MEMBERS_UPDATE,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get team member by id',
    description:
      'Returns one team member for the **View** modal: name, designation, email, mobile, displayOrder, businessVertical, status (**Active** / **Inactive**), image URL, social URLs, **sectors** (fixed: Building, Industries, Consumer Products, Facility Services). Soft-deleted excluded.',
  })
  @ApiParam({ name: 'id', description: 'Team member MongoDB id' })
  @ApiResponse({ status: 200, description: 'Team member details' })
  @ApiResponse({ status: 404, description: 'Team member not found' })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  async getTeamMemberById(
    @CurrentUser() user: { vendorId: string },
    @Param('id') id: string,
  ) {
    const data = await this.adminService.getTeamMemberById(user?.vendorId ?? '', id);
    return { message: 'Team member retrieved successfully', data };
  }

  @Patch('team-member/:id/status')
  @Permissions(PERMISSIONS.TEAM_MEMBERS_STATUS)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Toggle team member status',
    description:
      'Toggles team member (partner) **status**: **1** (active) ↔ **0** (inactive). Same as partner status toggle. Soft-deleted members (**2**) are not found.',
  })
  @ApiParam({ name: 'id', description: 'Team member MongoDB id' })
  @ApiResponse({
    status: 200,
    description: 'Team member status updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Team member not found' })
  @ApiResponse({ status: 400, description: 'Invalid id or unexpected status' })
  async updateTeamMemberStatus(
    @CurrentUser() user: { vendorId: string },
    @Param('id') id: string,
  ) {
    const data = await this.adminService.updateTeamMemberStatus(
      user?.vendorId ?? '',
      id,
    );
    return { message: 'Team member status updated successfully', data };
  }

  @Patch('change-password')
  @AllowAuthenticatedAdminPortalUser()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Change password',
    description:
      'Updates the logged-in user password after verifying the current password.',
  })
  @ApiBody({ type: ChangePasswordDto })
  @ApiResponse({ status: 200, description: 'Password changed successfully' })
  @ApiResponse({
    status: 400,
    description: 'Validation error or passwords do not match',
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid token or wrong current password',
  })
  async changePassword(
    @CurrentUser() user: { userId: string },
    @Body() changePasswordDto: ChangePasswordDto,
  ) {
    await this.manufacturersService.changePassword(
      user.userId,
      changePasswordDto,
    );
    return { message: 'Password changed successfully' };
  }

  @Get('manufacturers/:manufacturerId/certificates/plant-count')
  @AnyPermissions(PERMISSIONS.MANUFACTURERS_VERIFIED_VIEW)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Count certified plant certificates for a manufacturer',
    description:
      'Admin verified-manufacturers view. Returns plant-certificate page count (productStatus=2).',
  })
  @ApiParam({ name: 'manufacturerId', description: 'Manufacturer MongoDB ObjectId' })
  async countManufacturerPlantCertificates(
    @Param('manufacturerId') manufacturerId: string,
  ) {
    const id = String(manufacturerId ?? '').trim();
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid manufacturer ID format');
    }
    const manufacturer = await this.manufacturersService.findById(id);
    if (!manufacturer) {
      throw new NotFoundException('Manufacturer not found');
    }
    const plantCount =
      await this.vendorCertificateService.countManufacturerCertifiedPlantCertificates(
        id,
      );
    return {
      message: 'Manufacturer plant certificate count retrieved successfully',
      data: { plantCount, manufacturerId: id },
    };
  }

  @Get('manufacturers/:manufacturerId/certificates/bulk')
  @AnyPermissions(PERMISSIONS.MANUFACTURERS_VERIFIED_VIEW)
  @ApiOperation({
    summary: 'Bulk download manufacturer certificates (batched at 100)',
    description:
      'Admin verified-manufacturers view. If ≤100 plant certificates → streams a merged PDF. ' +
      'If >100 and no `batch` query → returns JSON batch metadata. ' +
      'If `batch=N` → streams PDF for that batch (≤100 pages).',
  })
  @ApiParam({ name: 'manufacturerId', description: 'Manufacturer MongoDB ObjectId' })
  @ApiQuery({ name: 'batch', required: false, description: '1-based batch number' })
  @ApiResponse({ status: 200, description: 'PDF stream or batch metadata JSON' })
  @ApiResponse({ status: 404, description: 'No certified products found' })
  async bulkDownloadManufacturerCertificates(
    @Param('manufacturerId') manufacturerId: string,
    @Query('batch') batchRaw?: string,
    @Res({ passthrough: true })
    res?: {
      setHeader: (k: string, v: string) => void;
    },
  ): Promise<StreamableFile | Record<string, unknown>> {
    const id = String(manufacturerId ?? '').trim();
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid manufacturer ID format');
    }
    const manufacturer = await this.manufacturersService.findById(id);
    if (!manufacturer) {
      throw new NotFoundException('Manufacturer not found');
    }

    const batchNum =
      batchRaw != null && String(batchRaw).trim() !== ''
        ? Number(batchRaw)
        : undefined;
    if (
      batchNum != null &&
      (!Number.isFinite(batchNum) || batchNum < 1 || !Number.isInteger(batchNum))
    ) {
      throw new BadRequestException('batch must be a positive integer');
    }

    const result = await this.vendorCertificateService.resolveBulkCertificates(
      id,
      {
        batch: batchNum,
        downloadUrlBase: `/admin/manufacturers/${encodeURIComponent(id)}/certificates/bulk`,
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
        res.setHeader(
          'X-GreenPro-Certificate-Count',
          String(file.certificateCount),
        );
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

  @Put('manufacturers/:id')
  @AnyPermissions(
    PERMISSIONS.MANUFACTURERS_UPDATE,
    PERMISSIONS.MANUFACTURERS_VERIFIED_UPDATE,
    PERMISSIONS.MANUFACTURERS_UNVERIFIED_UPDATE,
  )
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('manufacturer_image', {
      storage,
      fileFilter: (req, file, cb) => {
        if (!file) {
          cb(null, true);
          return;
        }
        const allowedMimes = [
          'image/jpeg',
          'image/jpg',
          'image/png',
          'image/gif',
        ];
        if (allowedMimes.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(new Error('Invalid file type. Only images are allowed.'), false);
        }
      },
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  @ApiOperation({
    summary: 'Update manufacturer details',
    description:
      'Updates manufacturer display name (required). **gpInternalId** and **manufacturerInitial** are allocated only when the manufacturer is **verified** (not while pending in the unverified queue). For verified manufacturers, optional **gpInternalId** / **manufacturerInitial** may be supplied. Supports optional image upload.',
  })
  @ApiParam({ name: 'id', description: 'Manufacturer ID' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        manufacturerName: {
          type: 'string',
          description: 'Manufacturer name',
        },
        gpInternalId: {
          type: 'string',
          description:
            'Optional for verified manufacturers (e.g. GPSC-000). Ignored while unverified (assigned on verify).',
          example: 'GPSC-000',
        },
        manufacturerInitial: {
          type: 'string',
          description:
            'Optional for verified (exactly 3 letters from company name, e.g. MTL). Ignored while unverified (assigned on verify).',
          example: 'MTL',
        },
        manufacturer_image: {
          type: 'string',
          format: 'binary',
          description: 'Manufacturer image (optional)',
        },
      },
      required: ['manufacturerName'],
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Manufacturer updated successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid data or format' })
  @ApiResponse({ status: 404, description: 'Manufacturer not found' })
  async updateManufacturer(
    @Param('id') id: string,
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const updateDto = plainToClass(UpdateManufacturerDto, {
      manufacturerName: body.manufacturerName,
      gpInternalId: body.gpInternalId,
      manufacturerInitial: body.manufacturerInitial,
    });

    const errors = await validate(updateDto);
    if (errors.length > 0) {
      const errorMessages = errors
        .map((error) => Object.values(error.constraints || {}))
        .flat();
      throw new BadRequestException(errorMessages.join(', '));
    }

    const imagePath = file
      ? (await uploadFile(file, 'manufacturers')).fileUrl
      : undefined;
    const manufacturer = await this.adminService.updateManufacturer(
      id,
      updateDto,
      imagePath,
    );
    return {
      message: 'Manufacturer updated successfully',
      data: manufacturer,
    };
  }

  @Patch('manufacturers/:id/status')
  @AnyPermissions(
    PERMISSIONS.MANUFACTURERS_STATUS,
    PERMISSIONS.MANUFACTURERS_VERIFIED_STATUS,
    PERMISSIONS.MANUFACTURERS_UNVERIFIED_STATUS,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Toggle manufacturer status',
    description:
      'Toggles manufacturer status: if current status is 1, sets to 2; if 2, sets to 1',
  })
  @ApiParam({ name: 'id', description: 'Manufacturer ID' })
  @ApiResponse({
    status: 200,
    description: 'Manufacturer status updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Manufacturer not found' })
  async updateManufacturerStatus(@Param('id') id: string) {
    const manufacturer = await this.adminService.updateManufacturerStatus(id);
    return {
      message: 'Manufacturer status updated successfully',
      data: manufacturer,
    };
  }

  @Patch('vendors/:id/status')
  @AnyPermissions(
    PERMISSIONS.MANUFACTURERS_STATUS,
    PERMISSIONS.MANUFACTURERS_VERIFIED_STATUS,
    PERMISSIONS.MANUFACTURERS_UNVERIFIED_STATUS,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Toggle vendor status',
    description:
      'Toggles vendor status: if current status is 0, sets to 1; if 1, sets to 0',
  })
  @ApiParam({ name: 'id', description: 'Vendor ID' })
  @ApiResponse({
    status: 200,
    description: 'Vendor status updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Vendor not found' })
  async updateVendorStatus(@Param('id') id: string) {
    const vendor = await this.adminService.updateVendorStatus(id);
    return {
      message: 'Vendor status updated successfully',
      data: vendor,
    };
  }
}
