import { Connection } from 'mongoose';
import { SequenceHelper } from './sequence.helper';

type TestMatchers = {
  toEqual(expected: unknown): void;
  toHaveLength(expected: number): void;
  toThrow(expected: string): void;
};

declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => Promise<void>) => void;
declare const expect: (actual: unknown) => TestMatchers & {
  resolves: TestMatchers;
  rejects: TestMatchers;
  not: TestMatchers;
};

describe('SequenceHelper', () => {
  it('syncs once and reserves one contiguous range for a batch', async () => {
    const calls: unknown[][] = [];
    const dataCollection = {
      findOne: async (...args: unknown[]) => {
        calls.push(['findOne', ...args]);
        return { productDocumentId: 5 };
      },
    };
    const sequenceCollection = {
      updateOne: async (...args: unknown[]) => {
        calls.push(['updateOne', ...args]);
        return { acknowledged: true };
      },
      findOneAndUpdate: async (...args: unknown[]) => {
        calls.push(['findOneAndUpdate', ...args]);
        return { sequenceValue: 8 };
      },
    };
    const collectionCalls: string[] = [];
    const connection = {
      collection: (name: string) => {
        collectionCalls.push(name);
        return name === 'sequences' ? sequenceCollection : dataCollection;
      },
    } as unknown as Connection;
    const helper = new SequenceHelper(connection);

    await expect(helper.reserveProductDocumentIds(3)).resolves.toEqual([
      6, 7, 8,
    ]);

    expect(calls.filter(([name]) => name === 'findOne')).toHaveLength(1);
    expect(calls.filter(([name]) => name === 'updateOne')).toHaveLength(1);
    expect(calls.filter(([name]) => name === 'findOneAndUpdate')).toHaveLength(
      1,
    );
    expect(calls.find(([name]) => name === 'findOneAndUpdate')).toEqual([
      'findOneAndUpdate',
      { _id: 'product_document_id' },
      { $inc: { sequenceValue: 3 } },
      { upsert: true, returnDocument: 'after' },
    ]);
    expect(collectionCalls).toEqual([
      'sequences',
      'all_product_documents',
      'sequences',
    ]);
  });

  it('does not access the database for an empty batch', async () => {
    const collectionCalls: string[] = [];
    const connection = {
      collection: (name: string) => {
        collectionCalls.push(name);
        return {};
      },
    } as unknown as Connection;
    const helper = new SequenceHelper(connection);

    await expect(helper.reserveProductDocumentIds(0)).resolves.toEqual([]);
    expect(collectionCalls).toEqual([]);
  });

  it('throws when the sequence reservation response has no numeric value', async () => {
    const sequenceCollection = {
      findOneAndUpdate: async () => ({}),
    };
    const connection = {
      collection: () => sequenceCollection,
    } as unknown as Connection;
    const helper = new SequenceHelper(connection);

    await expect(helper.reserveSequenceValues('test_id', 2)).rejects.toThrow(
      'Failed to reserve sequence values for test_id',
    );
  });
});
