import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel, InjectConnection } from '@nestjs/mongoose';
import { Model, Connection, Types } from 'mongoose';
import {
  ProcessWasteManagement,
  ProcessWasteManagementDocument,
} from './schemas/process-waste-management.schema';
import {
  AllProductDocument,
  AllProductDocumentDocument,
} from '../product-design/schemas/all-product-document.schema';
import { CreateProcessWasteManagementDto } from './dto/create-process-waste-management.dto';
import { SequenceHelper } from '../product-registration/helpers/sequence.helper';
import { DocumentSectionKey } from '../common/constants/document-section-key.constants';
import * as fs from 'fs';
import * as path from 'path';
import { uploadFile } from '../utils/upload-file.util';
import { ProductDocumentUploadNotificationHelper } from '../notifications/helpers/product-document-upload-notification.helper';
import { Product, ProductDocument } from '../product-registration/schemas/product.schema';
import { DocumentVersioningService } from '../documents/document-versioning.service';
import {
  isVendorResubmitCycle,
  trackInsertedCertificationDocuments,
} from '../documents/helpers/certification-document-version.util';
import { assertVendorCanEditUrn } from '../common/vendor/vendor-urn-edit.util';
import {
  resolveDesiredDocumentIdRefs,
  softDeleteUnkeptCertificationDocuments,
} from '../documents/helpers/desired-document-state.apply';
import { deleteUploadedFileByDocumentLink } from '../utils/upload-file.util';

@Injectable()
export class ProcessWasteManagementService implements OnModuleInit {
  constructor(
    @InjectModel(ProcessWasteManagement.name)
    private processWasteManagementModel: Model<ProcessWasteManagementDocument>,
    @InjectModel(AllProductDocument.name)
    private allProductDocumentModel: Model<AllProductDocumentDocument>,
    @InjectModel(Product.name)
    private productModel: Model<ProductDocument>,
    @InjectConnection() private connection: Connection,
    private sequenceHelper: SequenceHelper,
    private readonly documentUploadNotification: ProductDocumentUploadNotificationHelper,
    private readonly documentVersioningService: DocumentVersioningService,
  ) {}

  async onModuleInit() {
    const shouldSyncIndexes =
      String(process.env.SYNC_INDEXES_ON_BOOT || 'false').toLowerCase() ===
      'true';
    if (!shouldSyncIndexes) return;
    try {
      await this.processWasteManagementModel.syncIndexes();
    } catch (error) {
      console.error(
        '[process-waste-management] syncIndexes failed (check duplicates):',
        error,
      );
    }
  }

  /**
   * Safely convert string to ObjectId with validation
   */
  private toObjectId(
    id: string | Types.ObjectId,
    fieldName: string,
  ): Types.ObjectId {
    if (id instanceof Types.ObjectId) {
      return id;
    }
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException(`Invalid ${fieldName} format: ${id}`);
    }
    return new Types.ObjectId(id);
  }

  private async saveFileToUrnFolder(
    file: Express.Multer.File,
    urnNo: string,
    fileType: 'waste_management_supporting',
  ): Promise<string> {
    return (await uploadFile(file, `urns/${urnNo}`)).fileUrl;
  }

  /**
   * Create process waste management with file upload (DesiredState when keep list sent).
   */
  async createProcessWasteManagement(
    createProcessWasteManagementDto: CreateProcessWasteManagementDto,
    vendorId: string,
    wmSupportingDocumentsFiles?: Express.Multer.File[],
    existingDocumentIds?: string[],
  ): Promise<ProcessWasteManagementDocument> {
    await assertVendorCanEditUrn(
      this.productModel,
      vendorId,
      createProcessWasteManagementDto.urnNo,
    );
    const session = await this.connection.startSession();
    session.startTransaction();

    let createdFileFullPaths: string[] = [];
    let oldFileLinksToDeleteAfterCommit: string[] = [];

    try {
      // Convert vendorId to ObjectId
      const vendorObjectId = this.toObjectId(vendorId, 'vendorId');

      // Get current date
      const now = new Date();
      const existingWasteManagement = await this.processWasteManagementModel
        .findOne({ urnNo: createProcessWasteManagementDto.urnNo })
        .session(session);
      const processWasteManagementId =
        existingWasteManagement?.processWasteManagementId ??
        (await this.sequenceHelper.getProcessWasteManagementId());
      const uploadedWmFiles = Array.isArray(wmSupportingDocumentsFiles)
        ? wmSupportingDocumentsFiles
        : [];

      const liveDocs = await this.allProductDocumentModel
        .find({
          vendorId: vendorObjectId,
          urnNo: createProcessWasteManagementDto.urnNo,
          documentForm: DocumentSectionKey.PROCESS_WASTE_MANAGEMENT,
          isDeleted: { $ne: true },
        })
        .session(session);

      const keepRefs =
        existingDocumentIds !== undefined
          ? resolveDesiredDocumentIdRefs(existingDocumentIds)
          : null;

      const sync = await softDeleteUnkeptCertificationDocuments({
        documentModel: this.allProductDocumentModel,
        versioning: this.documentVersioningService,
        urnNo: createProcessWasteManagementDto.urnNo,
        sectionKey: DocumentSectionKey.PROCESS_WASTE_MANAGEMENT,
        vendorObjectId,
        now,
        session,
        liveDocs,
        keepRefs,
      });
      oldFileLinksToDeleteAfterCommit = sync.oldFileLinks;

      if (sync.retainIds.length) {
        await this.allProductDocumentModel.updateMany(
          { _id: { $in: sync.retainIds } },
          {
            $set: {
              formPrimaryId: processWasteManagementId,
              updatedDate: now,
            },
          },
          { session },
        );
      }

      let wmSupportingDocuments: number | null =
        sync.retainIds.length > 0 ? 1 : null;
      const wmSupportingDocumentsFilePaths: string[] = [];

      if (uploadedWmFiles.length > 0) {
        for (const wmSupportingDocumentsFile of uploadedWmFiles) {
          const wmSupportingDocumentsFilePath = await this.saveFileToUrnFolder(
            wmSupportingDocumentsFile,
            createProcessWasteManagementDto.urnNo,
            'waste_management_supporting',
          );
          wmSupportingDocumentsFilePaths.push(wmSupportingDocumentsFilePath);
          createdFileFullPaths.push(
            path.join('uploads', wmSupportingDocumentsFilePath),
          );
        }
        wmSupportingDocuments = 1;
      }

      // Create process waste management data
      const processWasteManagementData = {
        vendorId: vendorObjectId,
        urnNo: createProcessWasteManagementDto.urnNo,
        wmImplementationDetails:
          createProcessWasteManagementDto.wmImplementationDetails || '',
        wmSupportingDocuments,
        processWasteManagementStatus:
          createProcessWasteManagementDto.processWasteManagementStatus || 0,
        updatedDate: now,
      };
      const savedProcessWasteManagement = await this.processWasteManagementModel
        .findOneAndUpdate(
          { urnNo: createProcessWasteManagementDto.urnNo },
          {
            $set: processWasteManagementData,
            $setOnInsert: { processWasteManagementId, createdDate: now },
          },
          { upsert: true, new: true, session },
        )
        .exec();

      // Insert uploaded document into all_product_documents (master table)
      if (wmSupportingDocumentsFilePaths.length > 0) {
        const isResubmitCycle = await isVendorResubmitCycle(
          this.productModel,
          createProcessWasteManagementDto.urnNo,
          session,
        );
        const docsToInsert = [];
        const productDocumentIds =
          await this.sequenceHelper.reserveProductDocumentIds(
            wmSupportingDocumentsFilePaths.length,
          );
        for (let i = 0; i < wmSupportingDocumentsFilePaths.length; i++) {
          const productDocumentId = productDocumentIds[i];
          docsToInsert.push({
            productDocumentId,
            vendorId: vendorObjectId,
            urnNo: createProcessWasteManagementDto.urnNo,
            eoiNo: '',
            documentForm: DocumentSectionKey.PROCESS_WASTE_MANAGEMENT,
            documentFormSubsection: 'wm_supporting_documents',
            formPrimaryId: savedProcessWasteManagement.processWasteManagementId,
            documentName: path.basename(wmSupportingDocumentsFilePaths[i]),
            documentOriginalName: uploadedWmFiles[i].originalname,
            documentLink: wmSupportingDocumentsFilePaths[i],
            createdDate: now,
            updatedDate: now,
          });
        }
        const insertedDocs = await this.allProductDocumentModel.insertMany(
          docsToInsert,
          { session },
        );
        await trackInsertedCertificationDocuments({
          versioning: this.documentVersioningService,
          documentModel: this.allProductDocumentModel,
          urnNo: createProcessWasteManagementDto.urnNo,
          sectionKey: DocumentSectionKey.PROCESS_WASTE_MANAGEMENT,
          userId: vendorObjectId,
          vendorId: vendorObjectId,
          insertedDocs,
          isResubmitCycle,
          session,
          filesByIndex: uploadedWmFiles,
        });
      }

      await session.commitTransaction();
      session.endSession();

      for (const link of oldFileLinksToDeleteAfterCommit) {
        try {
          await deleteUploadedFileByDocumentLink(link);
        } catch {
          // ignore
        }
      }

      this.documentUploadNotification.notifyAfterDocumentsUploaded(
        vendorId,
        wmSupportingDocumentsFilePaths.length,
        createProcessWasteManagementDto.urnNo,
      );

      return savedProcessWasteManagement;
    } catch (error: any) {
      await session.abortTransaction();
      session.endSession();

      // Clean up uploaded file if transaction fails (file was moved to URN folder)
      try {
        for (const fullPath of createdFileFullPaths) {
          if (fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath);
          }
        }
      } catch (cleanupError: any) {
        console.error(
          '[Process Waste Management] File cleanup error:',
          cleanupError,
        );
      }

      console.error('[Process Waste Management] Create error:', error);
      throw new InternalServerErrorException(
        error.message || 'Failed to create process waste management record.',
      );
    }
  }
}
