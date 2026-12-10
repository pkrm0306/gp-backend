import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as fs from 'fs';
import * as path from 'path';
import {
  AllProductDocument,
  AllProductDocumentDocument,
} from '../product-design/schemas/all-product-document.schema';
import { SequenceHelper } from '../product-registration/helpers/sequence.helper';
import { DocumentSectionKey } from '../common/constants/document-section-key.constants';
import { CreateRawMaterialsEliminationOfOzoneDepletingGlobalWarmingSubstancesDto } from './dto/create-raw-materials-elimination-of-ozone-depleting-global-warming-substances.dto';
import { deleteUploadedFileByDocumentLink, uploadFile } from '../utils/upload-file.util';
import { softDeleteUnkeptRawMaterialsSupportingDocuments } from '../common/raw-materials/raw-materials-desired-document-sync.util';
import { DocumentVersioningService } from '../documents/document-versioning.service';
import { trackProductDocumentDeleteBatch } from '../documents/helpers/product-document-version.integration';
import { Product, ProductDocument } from '../product-registration/schemas/product.schema';
import { trackCertificationDocumentAfterCreate } from '../documents/helpers/certification-document-version.util';

@Injectable()
export class RawMaterialsEliminationOfOzoneDepletingGlobalWarmingSubstancesService {
  constructor(
    @InjectModel(AllProductDocument.name)
    private readonly allProductDocumentModel: Model<AllProductDocumentDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    private sequenceHelper: SequenceHelper,
    private readonly documentVersioningService: DocumentVersioningService,
  ) {}

  private toObjectId(id: string | Types.ObjectId, fieldName: string): Types.ObjectId {
    if (id instanceof Types.ObjectId) return id;
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException(`Invalid ${fieldName} format: ${id}`);
    }
    return new Types.ObjectId(id);
  }

  private async saveFileToUrnFolder(
    file: Express.Multer.File,
    urnNo: string,
    fileType: string,
  ): Promise<string> {
    return (await uploadFile(file, `urns/${urnNo}`)).fileUrl;
  }

  private mapDoc(d: AllProductDocumentDocument) {
    const o = typeof d.toObject === 'function' ? d.toObject() : d;
    return {
      _id: o._id,
      productDocumentId: o.productDocumentId,
      vendorId: o.vendorId,
      urnNo: o.urnNo,
      eoiNo: o.eoiNo,
      documentForm: o.documentForm,
      documentFormSubsection: o.documentFormSubsection,
      formPrimaryId: o.formPrimaryId,
      documentName: o.documentName,
      documentOriginalName: o.documentOriginalName,
      documentLink: o.documentLink,
      createdDate: o.createdDate,
      updatedDate: o.updatedDate,
    };
  }

  async create(
    dto: CreateRawMaterialsEliminationOfOzoneDepletingGlobalWarmingSubstancesDto,
    vendorId: string,
    options?: {
      uploadFiles?: Express.Multer.File[];
      existingDocumentIds?: string[];
      ozoneReportFile?: Express.Multer.File;
    },
  ) {
    try {
      const vendorObjectId = this.toObjectId(vendorId, 'vendorId');
      const urnNo = dto.urnNo.trim();
      const now = new Date();
      const uploadFiles =
        options?.uploadFiles ??
        (options?.ozoneReportFile ? [options.ozoneReportFile] : []);

      if (uploadFiles.length === 0 && options?.existingDocumentIds === undefined) {
        return {
          urnNo,
          vendorId: vendorObjectId.toString(),
          documents: [],
        };
      }

      const sync = await softDeleteUnkeptRawMaterialsSupportingDocuments({
        documentModel: this.allProductDocumentModel,
        versioning: this.documentVersioningService,
        urnNo,
        vendorObjectId,
        sectionKey:
          DocumentSectionKey.RAW_MATERIALS_ELIMINATION_OF_OZONE_DEPLETING_GLOBAL_WARMING_SUBSTANCES,
        documentForm:
          DocumentSectionKey.RAW_MATERIALS_ELIMINATION_OF_OZONE_DEPLETING_GLOBAL_WARMING_SUBSTANCES,
        existingDocumentIds: options?.existingDocumentIds,
        now,
      });

      const documents = [];
      const productDocumentIds =
        await this.sequenceHelper.reserveProductDocumentIds(uploadFiles.length);
      for (const [index, file] of uploadFiles.entries()) {
        const storedRelativePath = await this.saveFileToUrnFolder(
          file,
          urnNo,
          'ozone_depleting_global_warming_supporting_document',
        );
        const productDocumentId = productDocumentIds[index];
        const doc = await this.allProductDocumentModel.create({
          productDocumentId,
          vendorId: vendorObjectId,
          urnNo,
          eoiNo: '',
          documentForm:
            DocumentSectionKey.RAW_MATERIALS_ELIMINATION_OF_OZONE_DEPLETING_GLOBAL_WARMING_SUBSTANCES,
          documentFormSubsection: 'supporting_documents',
          formPrimaryId: productDocumentId,
          documentName: path.basename(storedRelativePath),
          documentOriginalName: file.originalname,
          documentLink: storedRelativePath,
          createdDate: now,
          updatedDate: now,
        });
        documents.push(this.mapDoc(doc));
        await trackCertificationDocumentAfterCreate({
          productModel: this.productModel,
          versioning: this.documentVersioningService,
          documentModel: this.allProductDocumentModel,
          urnNo,
          sectionKey:
            DocumentSectionKey.RAW_MATERIALS_ELIMINATION_OF_OZONE_DEPLETING_GLOBAL_WARMING_SUBSTANCES,
          userId: vendorObjectId,
          vendorId: vendorObjectId,
          doc,
          file,
        });
      }

      for (const link of sync.oldFileLinks) {
        try {
          await deleteUploadedFileByDocumentLink(link);
        } catch {
          // ignore
        }
      }

      return {
        urnNo,
        vendorId: vendorObjectId.toString(),
        documents,
      };
    } catch (error: any) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(
        error.message || 'Failed to upload ozone depleting/global warming document.',
      );
    }
  }

  async countPersistedByUrn(urnNo: string, vendorId: string): Promise<number> {
    if (!Types.ObjectId.isValid(vendorId)) {
      return 0;
    }
    return this.allProductDocumentModel
      .countDocuments({
        urnNo: urnNo.trim(),
        vendorId: new Types.ObjectId(vendorId),
        documentForm:
          DocumentSectionKey.RAW_MATERIALS_ELIMINATION_OF_OZONE_DEPLETING_GLOBAL_WARMING_SUBSTANCES,
        isDeleted: { $ne: true },
      })
      .exec();
  }

  async listByUrn(urnNo: string, vendorId: string) {
    try {
      const vendorObjectId = this.toObjectId(vendorId, 'vendorId');
      const rows = await this.allProductDocumentModel
        .find({
          urnNo: urnNo.trim(),
          vendorId: vendorObjectId,
          documentForm:
            DocumentSectionKey.RAW_MATERIALS_ELIMINATION_OF_OZONE_DEPLETING_GLOBAL_WARMING_SUBSTANCES,
          $or: [{ isDeleted: { $ne: true } }, { isDeleted: { $exists: false } }],
        })
        .sort({ productDocumentId: -1 })
        .exec();

      return {
        urnNo: urnNo.trim(),
        vendorId: vendorObjectId.toString(),
        documents: rows.map((row) => this.mapDoc(row)),
      };
    } catch (error: any) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(
        error.message || 'Failed to list ozone depleting/global warming documents.',
      );
    }
  }
}

