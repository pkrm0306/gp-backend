import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Sector, SectorDocument } from './schemas/sector.schema';
import {
  SectorIdCounter,
  SectorIdCounterDocument,
  SECTOR_ID_COUNTER_KEY,
} from './schemas/sector-id-counter.schema';
import { ListSectorsQueryDto } from './dto/list-sectors-query.dto';
import { CreateSectorDto } from './dto/create-sector.dto';
import { UpdateSectorDto } from './dto/update-sector.dto';
import { UpdateSectorStatusDto } from './dto/update-sector-status.dto';
import { RedisService } from '../common/redis/redis.service';
import {
  deleteUploadedFile,
  resolvePublicUploadUrl,
  uploadFile,
  type UploadResult,
} from '../utils/upload-file.util';
import {
  Category,
  CategoryDocument,
} from '../categories/schemas/category.schema';
import {
  Product,
  ProductDocument,
} from '../product-registration/schemas/product.schema';
import { matchActiveProducts } from '../product-registration/constants/active-product.filter';

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function csvEscape(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined) return '';
  const s = value instanceof Date ? value.toISOString() : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function validateSectorIcon(file: Express.Multer.File): void {
  const b = file.buffer;
  const png =
    !!b &&
    b.length >= 8 &&
    b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg =
    !!b && b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const webp =
    !!b &&
    b.length >= 12 &&
    b.toString('ascii', 0, 4) === 'RIFF' &&
    b.toString('ascii', 8, 12) === 'WEBP';
  const type = file.mimetype;
  const valid =
    (type === 'image/png' && png) ||
    ((type === 'image/jpeg' || type === 'image/jpg') && jpeg) ||
    (type === 'image/webp' && webp);
  if (!valid) {
    throw new BadRequestException(
      'Sector icon must be a PNG, JPG, JPEG, or WebP image',
    );
  }
  if (file.size > 5 * 1024 * 1024 || b.length > 5 * 1024 * 1024) {
    throw new BadRequestException('Sector icon must be 5 MB or smaller');
  }
}

@Injectable()
export class SectorsService implements OnModuleInit {
  private readonly logger = new Logger(SectorsService.name);

  constructor(
    @InjectModel(Sector.name)
    private sectorModel: Model<SectorDocument>,
    @InjectModel(SectorIdCounter.name)
    private counterModel: Model<SectorIdCounterDocument>,
    @InjectModel(Category.name)
    private categoryModel: Model<CategoryDocument>,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    @InjectModel(Product.name)
    private productModel: Model<ProductDocument>,
  ) {}

  /** Block sector delete when one or more categories still reference this sector id. */
  private async assertSectorNotAllocatedToCategories(sectorId: number): Promise<void> {
    const total = await this.categoryModel.countDocuments({ sector: sectorId }).exec();
    if (total === 0) {
      return;
    }

    const sample = await this.categoryModel
      .find({ sector: sectorId })
      .select('category_name')
      .sort({ category_name: 1 })
      .limit(5)
      .lean()
      .exec();

    const names = sample
      .map((c) => String(c.category_name ?? '').trim())
      .filter(Boolean);
    const nameHint =
      names.length > 0
        ? `: ${names.join(', ')}${total > names.length ? ', …' : ''}`
        : '';

    throw new ConflictException(
      `This sector cannot be deleted because it is assigned to ${total} ` +
        `categor${total === 1 ? 'y' : 'ies'}${nameHint}. ` +
        'Reassign or remove those categories first.',
    );
  }

  private getSectorListCacheTtlSeconds(): number {
    const ttl = parseInt(
      this.configService.get<string>('SECTOR_LIST_CACHE_TTL_SECONDS') ||
        this.configService.get<string>('CACHE_TTL_SECONDS') ||
        '60',
      10,
    );
    return Number.isFinite(ttl) && ttl > 0 ? ttl : 60;
  }

  private buildSectorListCacheKey(query: ListSectorsQueryDto): string {
    const normalized = {
      page: query.page ?? 1,
      limit: query.limit ?? 10,
      search: String(query.search || '').trim().toLowerCase(),
      status: query.status ?? null,
      sortBy: query.sortBy ?? 'id',
      order: query.order === 'desc' ? 'desc' : 'asc',
    };
    return this.redisService.buildKey(
      'sectors',
      'list',
      `v2:${JSON.stringify(normalized)}`,
    );
  }

  private toSectorResponse<T extends { icon?: string | null }>(doc: T) {
    const base =
      this.configService
        .get<string>('API_BASE_URL')
        ?.trim()
        .replace(/\/$/, '') ||
      `http://localhost:${this.configService.get<string>('PORT') || process.env.PORT || '3000'}`;
    return {
      ...doc,
      icon: resolvePublicUploadUrl(doc.icon, base),
    };
  }

  private async uploadSectorIcon(
    file: Express.Multer.File,
    name: string | undefined,
    existing?: { id: number; name: string },
  ): Promise<UploadResult> {
    validateSectorIcon(file);
    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        throw new BadRequestException('Sector name is required');
      }
      const normalize = (value: string) =>
        String(value ?? '')
          .trim()
          .replace(/\s+/g, ' ')
          .toLowerCase();
      const normalized = normalize(name);
      if (!existing || normalize(existing.name) !== normalized) {
        const rows = await this.sectorModel
          .find({
            ...this.notDeletedFilter(),
            ...(existing ? { id: { $ne: existing.id } } : {}),
          })
          .select('name')
          .lean()
          .exec();
        if (rows.some((row) => normalize(row.name) === normalized)) {
          throw new ConflictException('Name already exists');
        }
      }
    }
    return uploadFile(file, 'sectors');
  }

  private async discardSectorIcon(uploaded?: UploadResult): Promise<void> {
    if (!uploaded) return;
    await deleteUploadedFile({
      storage_type: uploaded.storage,
      s3_key: uploaded.s3Key,
      relativePath: uploaded.relativePath,
    });
  }

  private async invalidateSectorListCache(): Promise<void> {
    await this.redisService
      .deleteByPattern(this.redisService.buildKey('sectors', 'list', '*'))
      .catch((error) => {
        this.logger.warn(
          `Failed to invalidate sector list cache: ${(error as Error)?.message || 'unknown error'}`,
        );
      });
  }

  async onModuleInit(): Promise<void> {
    await this.syncSectorIdCounter();
  }

  private async getMaxSectorIdFromCollection(): Promise<number> {
    const agg = await this.sectorModel
      .aggregate([{ $group: { _id: null, maxId: { $max: '$id' } } }])
      .exec();
    const max = agg[0]?.maxId;
    return typeof max === 'number' && Number.isFinite(max) ? max : 0;
  }

  private async syncSectorIdCounter(): Promise<void> {
    const maxFromDocs = await this.getMaxSectorIdFromCollection();
    const existing = await this.counterModel
      .findOne({ _id: SECTOR_ID_COUNTER_KEY })
      .lean()
      .exec();
    const currentSeq = existing?.seq ?? 0;
    const seed = Math.max(currentSeq, maxFromDocs);
    await this.counterModel
      .updateOne(
        { _id: SECTOR_ID_COUNTER_KEY },
        { $set: { seq: seed } },
        { upsert: true },
      )
      .exec();
  }

  private async nextSectorId(): Promise<number> {
    const doc = await this.counterModel
      .findOneAndUpdate(
        { _id: SECTOR_ID_COUNTER_KEY },
        { $inc: { seq: 1 } },
        { new: true, upsert: true },
      )
      .exec();
    if (!doc || typeof doc.seq !== 'number' || !Number.isFinite(doc.seq)) {
      throw new Error('Failed to allocate sector id');
    }
    return doc.seq;
  }

  parseSectorId(param: string): number {
    const n = parseInt(param, 10);
    if (!Number.isFinite(n) || n < 1) {
      throw new BadRequestException('Invalid sector id');
    }
    return n;
  }

  private notDeletedFilter(): Record<string, unknown> {
    return {
      $or: [{ deleted_at: null }, { deleted_at: { $exists: false } }],
    };
  }

  private buildListFilter(query: ListSectorsQueryDto): Record<string, unknown> {
    const base = this.notDeletedFilter();
    const and: Record<string, unknown>[] = [base];

    if (query.search !== undefined && query.search.trim() !== '') {
      and.push({
        name: { $regex: new RegExp(escapeRegex(query.search.trim()), 'i') },
      });
    }
    if (query.status !== undefined) {
      and.push({ status: query.status });
    }

    if (and.length === 1) {
      return and[0];
    }
    return { $and: and };
  }

  async findAllPaginated(query: ListSectorsQueryDto) {
    const cacheKey = this.buildSectorListCacheKey(query);
    try {
      const cached = await this.redisService.get<{
        message: string;
        data: unknown[];
        total: number;
        page: number;
        limit: number;
      }>(cacheKey);
      if (cached && Array.isArray(cached.data)) {
        return cached;
      }
    } catch (error) {
      this.logger.warn(
        `Sector list cache read failed: ${(error as Error)?.message || 'unknown error'}`,
      );
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const sortBy = query.sortBy ?? 'id';
    const order = query.order ?? 'asc';
    const sortOrder = order === 'desc' ? -1 : 1;
    const sort: Record<string, 1 | -1> = { [sortBy]: sortOrder };

    const filter = this.buildListFilter(query);
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.sectorModel
        .find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.sectorModel.countDocuments(filter).exec(),
    ]);

    const response = {
      message: 'Sectors retrieved successfully',
      data: data.map((doc) => this.toSectorResponse(doc)),
      total,
      page,
      limit,
    };
    this.redisService
      .set(cacheKey, response, this.getSectorListCacheTtlSeconds())
      .catch((error) => {
        this.logger.warn(
          `Sector list cache write failed: ${(error as Error)?.message || 'unknown error'}`,
        );
      });
    return response;
  }

  async findOneById(id: number) {
    const doc = await this.sectorModel
      .findOne({ id, ...this.notDeletedFilter() })
      .lean()
      .exec();
    if (!doc) {
      throw new NotFoundException('Sector not found');
    }
    return this.toSectorResponse(doc);
  }

  async findAllForWebsitePublic() {
    const categoryIds = await this.productModel
      .distinct('categoryId', matchActiveProducts())
      .exec();
    if (!categoryIds.length) {
      return [];
    }
    const sectorIds = await this.categoryModel
      .distinct('sector', { _id: { $in: categoryIds.filter(Boolean) } })
      .exec();
    if (!sectorIds.length) {
      return [];
    }
    const rows = await this.sectorModel
      .find({
        id: { $in: sectorIds },
        status: 1,
        ...this.notDeletedFilter(),
      })
      .select('id name description icon')
      .sort({ id: 1 })
      .lean()
      .exec();
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description ?? '',
      icon: this.toSectorResponse(row).icon,
    }));
  }

  async getSectorIconsByNumericIds(
    sectorIds: number[],
  ): Promise<Map<number, string | null>> {
    const rows = await this.sectorModel
      .find({
        id: { $in: [...new Set(sectorIds)] },
        ...this.notDeletedFilter(),
      })
      .select('id icon')
      .lean()
      .exec();
    return new Map(
      rows.map((row) => [row.id, this.toSectorResponse(row).icon]),
    );
  }

  /** Ensures sector `id` exists and is not soft-deleted (for standards / validation). */
  async assertSectorExists(sectorId: number): Promise<void> {
    if (!Number.isInteger(sectorId) || sectorId < 1) {
      throw new BadRequestException('Invalid sector id');
    }
    const ok = await this.sectorModel.exists({
      id: sectorId,
      ...this.notDeletedFilter(),
    });
    if (!ok) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Unknown sector id',
        sector: sectorId,
      });
    }
  }

  /** Sector display names for numeric sector ids (GET /sectors `id`). */
  async getSectorNamesByNumericIds(
    sectorIds: Array<number | undefined | null>,
  ): Promise<Map<number, string>> {
    const unique = [
      ...new Set(
        sectorIds.filter(
          (x): x is number =>
            typeof x === 'number' && Number.isInteger(x) && x >= 1,
        ),
      ),
    ];
    if (!unique.length) {
      return new Map();
    }
    const rows = await this.sectorModel
      .find({ id: { $in: unique }, ...this.notDeletedFilter() })
      .select('id name')
      .lean()
      .exec();
    return new Map(rows.map((r) => [r.id as number, r.name as string]));
  }

  async create(dto: CreateSectorDto, icon?: Express.Multer.File) {
    if (!icon) {
      throw new BadRequestException('Sector icon is required');
    }
    const uploaded = await this.uploadSectorIcon(icon, dto.name ?? '');
    let created;
    try {
      const now = new Date();
      const sectorId = await this.nextSectorId();
      const doc = await this.sectorModel.create({
        id: sectorId,
        name: dto.name.trim(),
        description: dto.description?.trim() ?? '',
        icon: uploaded.fileUrl,
        status: dto.status ?? 1,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      });
      created = doc.toObject();
    } catch (error) {
      await this.discardSectorIcon(uploaded);
      throw error;
    }
    await this.invalidateSectorListCache();
    return this.toSectorResponse(created);
  }

  async update(id: number, dto: UpdateSectorDto, icon?: Express.Multer.File) {
    if (String(dto.remove_icon) === '1') {
      throw new BadRequestException('Sector icon is required');
    }
    if (
      dto.name === undefined &&
      dto.description === undefined &&
      dto.status === undefined &&
      !icon
    ) {
      throw new BadRequestException(
        'Provide name, description, status and/or icon to update',
      );
    }
    const set: Record<string, unknown> = { updated_at: new Date() };
    if (dto.name !== undefined) {
      set.name = dto.name.trim();
    }
    if (dto.description !== undefined) {
      set.description = dto.description.trim();
    }
    if (dto.status !== undefined) {
      set.status = dto.status;
    }

    const existing = await this.sectorModel
      .findOne({ id, ...this.notDeletedFilter() })
      .select('id name icon')
      .lean()
      .exec();
    if (!existing) {
      throw new NotFoundException('Sector not found');
    }
    if (!icon && !String(existing.icon ?? '').trim()) {
      throw new BadRequestException('Sector icon is required');
    }

    let uploaded: UploadResult | undefined;
    if (icon) {
      uploaded = await this.uploadSectorIcon(icon, dto.name, existing);
      set.icon = uploaded.fileUrl;
    }

    let updated;
    try {
      updated = await this.sectorModel
        .findOneAndUpdate(
          { id, ...this.notDeletedFilter() },
          { $set: set },
          { new: true },
        )
        .lean()
        .exec();
      if (!updated) {
        throw new NotFoundException('Sector not found');
      }
    } catch (error) {
      await this.discardSectorIcon(uploaded);
      throw error;
    }
    await this.invalidateSectorListCache();
    return this.toSectorResponse(updated);
  }

  async updateStatus(id: number, dto: UpdateSectorStatusDto) {
    const updated = await this.sectorModel
      .findOneAndUpdate(
        { id, ...this.notDeletedFilter() },
        { $set: { status: dto.status, updated_at: new Date() } },
        { new: true },
      )
      .lean()
      .exec();
    if (!updated) {
      throw new NotFoundException('Sector not found');
    }
    await this.invalidateSectorListCache();
    return updated;
  }

  async softDelete(id: number) {
    await this.assertSectorNotAllocatedToCategories(id);

    const updated = await this.sectorModel
      .findOneAndUpdate(
        { id, ...this.notDeletedFilter() },
        { $set: { deleted_at: new Date(), updated_at: new Date() } },
        { new: true },
      )
      .lean()
      .exec();
    if (!updated) {
      throw new NotFoundException('Sector not found');
    }
    await this.invalidateSectorListCache();
    return updated;
  }

  /** CSV rows for non-deleted sectors; same filters as list (search, status) — no pagination */
  async buildCsvExport(query: ListSectorsQueryDto): Promise<string> {
    const sortBy = query.sortBy ?? 'id';
    const order = query.order ?? 'asc';
    const sort: Record<string, 1 | -1> = {
      [sortBy]: order === 'desc' ? -1 : 1,
    };
    const filter = this.buildListFilter(query);
    const rows = await this.sectorModel.find(filter).sort(sort).lean().exec();

    const header = [
      'id',
      'name',
      'description',
      'status',
      'created_at',
      'updated_at',
    ];
    const lines = [
      header.join(','),
      ...rows.map((r) =>
        [r.id, r.name, r.description, r.status, r.created_at, r.updated_at]
          .map(csvEscape)
          .join(','),
      ),
    ];
    return lines.join('\r\n');
  }

  /** Active sectors for admin/vendor filter dropdowns (Building, Industries, …). */
  async buildDropdownOptions(): Promise<Array<{ value: string; label: string }>> {
    const rows = await this.sectorModel
      .find({ status: 1, deleted_at: null })
      .select('id name')
      .sort({ name: 1 })
      .lean()
      .exec();
    return (rows ?? [])
      .map((row) => {
        const id = Number((row as { id?: number }).id);
        if (!Number.isFinite(id)) {
          return null;
        }
        const label = String((row as { name?: string }).name ?? '').trim();
        return {
          value: String(id),
          label: label || `Sector ${id}`,
        };
      })
      .filter((row): row is { value: string; label: string } => row != null);
  }
}
