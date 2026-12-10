import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { countVendorUrnDocuments } from '../common/raw-materials/raw-materials-upload.util';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  RawMaterialsOptimizationOfRawMix,
  RawMaterialsOptimizationOfRawMixDocument,
} from './schemas/raw-materials-optimization-of-raw-mix.schema';
import { CreateRawMaterialsOptimizationOfRawMixDto } from './dto/create-raw-materials-optimization-of-raw-mix.dto';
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
  mapRawMaterialsManufacturingUnitForSave,
  RAW_MATERIALS_MANUFACTURING_UNIT_NUMERIC_KEYS,
  withRawMaterialsNumericFields,
} from '../common/raw-materials/raw-materials-upload.util';

const RAW_MIX_UNIT_KEYS = [
  'unitName',
  'year',
  'yeardata1',
  'yeardata2',
  'yeardata3',
];

type RawMixProductDocumentRow = {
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
export class RawMaterialsOptimizationOfRawMixService {
  constructor(
    @InjectModel(RawMaterialsOptimizationOfRawMix.name)
    private model: Model<RawMaterialsOptimizationOfRawMixDocument>,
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

  private async saveFileToUrnFolder(
    file: Express.Multer.File,
    urnNo: string,
    fileType: string,
  ): Promise<string> {
    return (await uploadFile(file, `urns/${urnNo}`)).fileUrl;
  }

  private toResponseUnit(row: Partial<RawMaterialsOptimizationOfRawMix>) {
    const numericNormalized = withRawMaterialsNumericFields(
      {
        year: row.year,
        yeardata1: row.yeardata1,
        yeardata2: row.yeardata2,
        yeardata3: row.yeardata3,
      } as Record<string, unknown>,
      RAW_MATERIALS_MANUFACTURING_UNIT_NUMERIC_KEYS,
    );
    const asVendorDisplay = (value: unknown): number | string | null => {
      if (value === null || value === undefined || value === '') return null;
      const n = Number(value);
      if (!Number.isFinite(n)) return null;
      return n === 0 ? '0' : n;
    };
    return {
      rawMaterialsOptimizationOfRawMixId: row.rawMaterialsOptimizationOfRawMixId,
      unitName: row.unitName,
      year: asVendorDisplay(numericNormalized.year),
      yeardata1: asVendorDisplay(numericNormalized.yeardata1),
      yeardata2: asVendorDisplay(numericNormalized.yeardata2),
      yeardata3: asVendorDisplay(numericNormalized.yeardata3),
    };
  }

  private mapProductDocument(d: AllProductDocumentDocument): RawMixProductDocumentRow {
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
    dto: CreateRawMaterialsOptimizationOfRawMixDto,
    vendorId: string,
    options?: {
      uploadFiles?: Express.Multer.File[];
      existingDocumentIds?: string[];
      optimizationOfRawMixFile?: Express.Multer.File;
    },
  ): Promise<{
    urnNo: string;
    vendorId: string;
    units: Array<{
      rawMaterialsOptimizationOfRawMixId: number;
      unitName: string;
      year: number | string | null;
      yeardata1: number | string | null;
      yeardata2: number | string | null;
      yeardata3: number | string | null;
    }>;
    documents: RawMixProductDocumentRow[];
  }> {
    try {
      const vendorObjectId = this.toObjectId(vendorId, 'vendorId');
      const urnNo = dto.urnNo.trim();
      const uploadFiles =
        options?.uploadFiles ??
        (options?.optimizationOfRawMixFile ? [options.optimizationOfRawMixFile] : []);
      const now = new Date();
      const docsToCreate: Array<
        Omit<RawMaterialsOptimizationOfRawMix, 'createdDate' | 'updatedDate'> & {
          createdDate: Date;
          updatedDate: Date;
        }
      > = [];

      const meaningfulUnits = filterMeaningfulRows(
        (dto.units ?? []) as unknown as Array<Record<string, unknown>>,
        RAW_MIX_UNIT_KEYS,
      );

      assertUnitYearFieldsPositive(meaningfulUnits);

      const unitIds = await this.sequenceHelper.reserveSequenceValuesSynced(
        'raw_materials_optimization_of_raw_mix_id',
        'raw_materials_optimization_of_raw_mix',
        'rawMaterialsOptimizationOfRawMixId',
        meaningfulUnits.length,
      );

      for (const [unitIndex, unit] of meaningfulUnits.entries()) {
        // if (Number(unit.year ?? 0) <= 0) {
        //   throw new BadRequestException(
        //     'year must be greater than 0 for each unit',
        //   );
        // }
        const id = unitIds[unitIndex];
        const mapped = mapRawMaterialsManufacturingUnitForSave(unit);
        docsToCreate.push({
          rawMaterialsOptimizationOfRawMixId: id,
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
      const documents: RawMixProductDocumentRow[] = [];

      if (uploadFiles.length > 0 || options?.existingDocumentIds !== undefined) {
        const sync = await softDeleteUnkeptRawMaterialsSupportingDocuments({
          documentModel: this.allProductDocumentModel,
          versioning: this.documentVersioningService,
          urnNo,
          vendorObjectId,
          sectionKey: DocumentSectionKey.RAW_MATERIALS_RAW_MIX_OPTIMIZATION,
          documentForm: DocumentSectionKey.RAW_MATERIALS_RAW_MIX_OPTIMIZATION,
          existingDocumentIds: options?.existingDocumentIds,
          now,
        });
        const productDocumentIds =
          await this.sequenceHelper.reserveProductDocumentIds(
            uploadFiles.length,
          );
        for (let i = 0; i < uploadFiles.length; i++) {
          const file = uploadFiles[i];
          const storedRelativePath = await this.saveFileToUrnFolder(
            file,
            urnNo,
            'raw_mix_optimization_supporting_document',
          );
          const productDocumentId = productDocumentIds[i];
          const createdDoc = await this.allProductDocumentModel.create({
            productDocumentId,
            vendorId: vendorObjectId,
            urnNo,
            eoiNo: '',
            documentForm: DocumentSectionKey.RAW_MATERIALS_RAW_MIX_OPTIMIZATION,
            documentFormSubsection: 'supporting_documents',
            formPrimaryId: i === 0 ? (created[0]?.rawMaterialsOptimizationOfRawMixId ?? productDocumentId) : productDocumentId,
            documentName: path.basename(storedRelativePath),
            documentOriginalName: file.originalname,
            documentLink: storedRelativePath,
            createdDate: now,
            updatedDate: now,
          });
          await trackCertificationDocumentAfterCreate({
            productModel: this.productModel,
            versioning: this.documentVersioningService,
            documentModel: this.allProductDocumentModel,
            urnNo,
            sectionKey: DocumentSectionKey.RAW_MATERIALS_RAW_MIX_OPTIMIZATION,
            userId: vendorObjectId,
            vendorId: vendorObjectId,
            doc: createdDoc,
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
      console.error(
        '[Raw Materials Optimization Of Raw Mix] Create error:',
        error,
      );
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(
        error.message ||
          'Failed to create raw materials optimization of raw mix record.',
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
        .sort({ rawMaterialsOptimizationOfRawMixId: 1 })
        .exec();

      const docRows = await this.allProductDocumentModel
        .find({
          urnNo: trimmedUrn,
          vendorId: vendorObjectId,
          documentForm: DocumentSectionKey.RAW_MATERIALS_RAW_MIX_OPTIMIZATION,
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
      console.error(
        '[Raw Materials Optimization Of Raw Mix] List error:',
        error,
      );
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(
        error.message ||
          'Failed to list raw materials optimization of raw mix records.',
      );
    }
  }
}
