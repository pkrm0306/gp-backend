import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { countVendorUrnDocuments } from '../common/raw-materials/raw-materials-upload.util';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  RawMaterialsRecovery,
  RawMaterialsRecoveryDocument,
} from './schemas/raw-materials-recovery.schema';
import { CreateRawMaterialsRecoveryDto } from './dto/create-raw-materials-recovery.dto';
import { SequenceHelper } from '../product-registration/helpers/sequence.helper';
import {
  AllProductDocument,
  AllProductDocumentDocument,
} from '../product-design/schemas/all-product-document.schema';
import { DocumentSectionKey } from '../common/constants/document-section-key.constants';
import * as fs from 'fs';
import * as path from 'path';
import { deleteUploadedFileByDocumentLink, uploadFile } from '../utils/upload-file.util';
import { softDeleteUnkeptRawMaterialsSupportingDocuments } from '../common/raw-materials/raw-materials-desired-document-sync.util';
import { DocumentVersioningService } from '../documents/document-versioning.service';
import { Product, ProductDocument } from '../product-registration/schemas/product.schema';
import { trackCertificationDocumentAfterCreate } from '../documents/helpers/certification-document-version.util';
import {
  assertUnitYearFieldsPositive,
  filterMeaningfulRows,
  mapRawMaterialsStandardGridUnitForSave,
  RAW_MATERIALS_STANDARD_GRID_NUMERIC_KEYS,
  withRawMaterialsNumericFields,
} from '../common/raw-materials/raw-materials-upload.util';

const RECOVERY_UNIT_KEYS = [
  'unitName',
  'year',
  'unit1',
  'yeardata1',
  'unit2',
  'yeardata2',
];

type RecoveryProductDocumentRow = {
  _id: unknown;
  productDocumentId: number;
  vendorId: Types.ObjectId;
  urnNo: string;
  eoiNo?: string;
  documentForm: string;
  documentFormSubsection?: string;
  formPrimaryId: number;
  documentName: string;
  documentOriginalName: string;
  documentLink: string;
  createdDate: Date;
  updatedDate: Date;
};

@Injectable()
export class RawMaterialsRecoveryService {
  constructor(
    @InjectModel(RawMaterialsRecovery.name)
    private model: Model<RawMaterialsRecoveryDocument>,
    @InjectModel(AllProductDocument.name)
    private allProductDocumentModel: Model<AllProductDocumentDocument>,
    @InjectModel(Product.name)
    private productModel: Model<ProductDocument>,
    private sequenceHelper: SequenceHelper,
    private readonly documentVersioningService: DocumentVersioningService,
  ) {}

  private toObjectId(
    id: string | Types.ObjectId,
    fieldName: string,
  ): Types.ObjectId {
    if (id instanceof Types.ObjectId) return id;
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException(`Invalid ${fieldName} format: ${id}`);
    }
    return new Types.ObjectId(id);
  }

  private roundToTwo(value: number): number {
    return Math.round(value * 100) / 100;
  }

  private async saveFileToUrnFolder(
    file: Express.Multer.File,
    urnNo: string,
    fileType: string,
  ): Promise<string> {
    return (await uploadFile(file, `urns/${urnNo}`)).fileUrl;
  }

  private toResponseUnit(row: Partial<RawMaterialsRecovery>) {
    return withRawMaterialsNumericFields(
      {
        rawMaterialsRecoveryId: row.rawMaterialsRecoveryId,
        unitName: row.unitName,
        year: row.year,
        unit1: row.unit1,
        yeardata1: row.yeardata1,
        unit2: row.unit2,
        yeardata2: row.yeardata2,
        yeardata3:
          row.yeardata3 === undefined || row.yeardata3 === null
            ? null
            : this.roundToTwo(Number(row.yeardata3)),
      },
      RAW_MATERIALS_STANDARD_GRID_NUMERIC_KEYS,
    );
  }

  private mapProductDocument(d: AllProductDocumentDocument): RecoveryProductDocumentRow {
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
    dto: CreateRawMaterialsRecoveryDto,
    vendorId: string,
    options?: {
      uploadFiles?: Express.Multer.File[];
      existingDocumentIds?: string[];
      recoveryFile?: Express.Multer.File;
    },
  ): Promise<{
    urnNo: string;
    vendorId: string;
    units: Array<{
      rawMaterialsRecoveryId: number;
      unitName: string;
      year: number;
      unit1: number;
      yeardata1: number;
      unit2: number;
      yeardata2: number;
      yeardata3: number;
    }>;
    documents: RecoveryProductDocumentRow[];
  }> {
    try {
      const vendorObjectId = this.toObjectId(vendorId, 'vendorId');
      const urnNo = dto.urnNo.trim();
      const now = new Date();
      const uploadFiles =
        options?.uploadFiles ??
        (options?.recoveryFile ? [options.recoveryFile] : []);
      const docsToCreate: Array<
        Omit<RawMaterialsRecovery, 'createdDate' | 'updatedDate'> & {
          createdDate: Date;
          updatedDate: Date;
        }
      > = [];

      const meaningfulUnits = filterMeaningfulRows(
        (dto.units ?? []) as unknown as Array<Record<string, unknown>>,
        RECOVERY_UNIT_KEYS,
      );

      assertUnitYearFieldsPositive(meaningfulUnits);

      const unitIds = await this.sequenceHelper.reserveSequenceValuesSynced(
        'raw_materials_recovery_id',
        'raw_materials_recovery',
        'rawMaterialsRecoveryId',
        meaningfulUnits.length,
      );

      for (const [unitIndex, unit] of meaningfulUnits.entries()) {
        const mapped = mapRawMaterialsStandardGridUnitForSave(unit);
        const id = unitIds[unitIndex];
        docsToCreate.push({
          rawMaterialsRecoveryId: id,
          urnNo,
          vendorId: vendorObjectId,
          ...mapped,
          createdDate: now,
          updatedDate: now,
        });
      }

      // Replace behavior: keep only the units coming in current request for this URN+vendor.
      await this.model.deleteMany({ urnNo, vendorId: vendorObjectId });
      const created = await this.model.insertMany(docsToCreate);
      const documents: RecoveryProductDocumentRow[] = [];

      if (uploadFiles.length > 0 || options?.existingDocumentIds !== undefined) {
        const sync = await softDeleteUnkeptRawMaterialsSupportingDocuments({
          documentModel: this.allProductDocumentModel,
          versioning: this.documentVersioningService,
          urnNo,
          vendorObjectId,
          sectionKey: DocumentSectionKey.RAW_MATERIALS_RECOVERY,
          documentForm: DocumentSectionKey.RAW_MATERIALS_RECOVERY,
          existingDocumentIds: options?.existingDocumentIds,
          now,
        });
        const formPrimaryId =
          created[0]?.rawMaterialsRecoveryId ??
          (await this.sequenceHelper.getProductDocumentId());
        const productDocumentIds =
          await this.sequenceHelper.reserveProductDocumentIds(
            uploadFiles.length,
          );
        for (let i = 0; i < uploadFiles.length; i++) {
          const file = uploadFiles[i];
          const storedRelativePath = await this.saveFileToUrnFolder(
            file,
            urnNo,
            'recovery_supporting_document',
          );
          const productDocumentId = productDocumentIds[i];
          const masterDoc = await this.allProductDocumentModel.create({
            productDocumentId,
            vendorId: vendorObjectId,
            urnNo,
            eoiNo: '',
            documentForm: DocumentSectionKey.RAW_MATERIALS_RECOVERY,
            documentFormSubsection: 'supporting_documents',
            formPrimaryId: i === 0 ? formPrimaryId : productDocumentId,
            documentName: path.basename(storedRelativePath),
            documentOriginalName: file.originalname,
            documentLink: storedRelativePath,
            createdDate: now,
            updatedDate: now,
          });
          documents.push(this.mapProductDocument(masterDoc));
          await trackCertificationDocumentAfterCreate({
            productModel: this.productModel,
            versioning: this.documentVersioningService,
            documentModel: this.allProductDocumentModel,
            urnNo,
            sectionKey: DocumentSectionKey.RAW_MATERIALS_RECOVERY,
            userId: vendorObjectId,
            vendorId: vendorObjectId,
            doc: masterDoc,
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
      }

      return {
        urnNo,
        vendorId: vendorObjectId.toString(),
        units: created.map((row) => this.toResponseUnit(row.toObject())),
        documents,
      };
    } catch (error: any) {
      console.error('[Raw Materials Recovery] Create error:', error);
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(
        error.message || 'Failed to create raw materials recovery record.',
      );
    }
  }

  async countPersistedByUrn(urnNo: string, vendorId: string): Promise<number> {
    return countVendorUrnDocuments(this.model, urnNo, vendorId);
  }

  async listByUrn(urnNo: string, vendorId: string) {
    try {
      const vendorObjectId = this.toObjectId(vendorId, 'vendorId');
      const trimmedUrn = urnNo.trim();
      const rows = await this.model
        .find({ urnNo: trimmedUrn, vendorId: vendorObjectId })
        .sort({ rawMaterialsRecoveryId: 1 })
        .exec();

      const docRows = await this.allProductDocumentModel
        .find({
          urnNo: trimmedUrn,
          vendorId: vendorObjectId,
          documentForm: DocumentSectionKey.RAW_MATERIALS_RECOVERY,
          $or: [{ isDeleted: { $ne: true } }, { isDeleted: { $exists: false } }],
        })
        .sort({ productDocumentId: -1 })
        .exec();

      return {
        urnNo: trimmedUrn,
        vendorId: vendorObjectId.toString(),
        units: rows.map((row) => this.toResponseUnit(row.toObject())),
        documents: docRows.map((d) => this.mapProductDocument(d)),
      };
    } catch (error: any) {
      console.error('[Raw Materials Recovery] List error:', error);
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(
        error.message || 'Failed to list raw materials recovery records.',
      );
    }
  }
}
