import { findRenewMpUnitsForRead } from './renew-mp-units-read.util';

describe('findRenewMpUnitsForRead', () => {
  function mockModel(rows: Array<Record<string, unknown>>) {
    return {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue(rows),
          }),
        }),
      }),
    } as any;
  }

  it('does not fall back to certified MP units by default (vendor list)', async () => {
    const renewMp = mockModel([]);
    const certMp = mockModel([
      {
        processMpManufacturingUnitId: 7,
        urnNo: 'URN-1',
        unitName: 'Plant A',
        ecdProductionYear3: 100,
      },
    ]);

    const rows = await findRenewMpUnitsForRead(
      renewMp,
      certMp,
      'URN-1',
      { _id: 'cycle1', cycleNo: 1 } as any,
    );

    expect(rows).toHaveLength(0);
    expect(certMp.find).not.toHaveBeenCalled();
  });

  it('falls back to certified MP units when allowCertFallback is true', async () => {
    const renewMp = mockModel([]);
    const certMp = mockModel([
      {
        processMpManufacturingUnitId: 7,
        urnNo: 'URN-1',
        unitName: 'Plant A',
        ecdProductionYear3: 100,
      },
    ]);

    const rows = await findRenewMpUnitsForRead(
      renewMp,
      certMp,
      'URN-1',
      { _id: 'cycle1', cycleNo: 1 } as any,
      { allowCertFallback: true },
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]?.unitName).toBe('Plant A');
    expect(rows[0]?.processMpManufacturingUnitId).toBe(7);
    // Cert fallback must not forge a renew id
    expect(rows[0]?.processRenewMpManufacturingUnitId).toBeUndefined();
    expect(certMp.find).toHaveBeenCalled();
  });

  it('returns renew rows when present without querying cert', async () => {
    const renewMp = mockModel([
      {
        processRenewMpManufacturingUnitId: 3,
        urnNo: 'URN-1',
        unitName: 'Renew Plant',
      },
    ]);
    const certMp = mockModel([]);

    const rows = await findRenewMpUnitsForRead(
      renewMp,
      certMp,
      'URN-1',
      { _id: 'cycle1', cycleNo: 2 } as any,
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]?.processRenewMpManufacturingUnitId).toBe(3);
    expect(certMp.find).not.toHaveBeenCalled();
  });

  it('skips empty cert shells and prefers URN-wide renew rows', async () => {
    const renewFind = jest
      .fn()
      .mockReturnValueOnce({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([]),
          }),
        }),
      })
      .mockReturnValueOnce({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([]),
          }),
        }),
      })
      .mockReturnValueOnce({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([
              {
                processRenewMpManufacturingUnitId: 19,
                urnNo: 'URN-1',
                unitName: 'test',
                ecdProductionYear3: 11,
              },
            ]),
          }),
        }),
      });
    const renewMp = { find: renewFind } as any;
    const certMp = mockModel([
      {
        processMpManufacturingUnitId: 83,
        urnNo: 'URN-1',
        unitName: '',
        ecdProductionYear3: null,
      },
    ]);

    const rows = await findRenewMpUnitsForRead(
      renewMp,
      certMp,
      'URN-1',
      { _id: 'wrong-cycle', cycleNo: 1 } as any,
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]?.unitName).toBe('test');
    expect(certMp.find).not.toHaveBeenCalled();
  });

  it('does not return empty-shell cert rows even with allowCertFallback', async () => {
    const renewMp = mockModel([]);
    const certMp = mockModel([
      {
        processMpManufacturingUnitId: 83,
        urnNo: 'URN-1',
        unitName: '',
        ecdProductionYear3: null,
      },
    ]);

    const rows = await findRenewMpUnitsForRead(
      renewMp,
      certMp,
      'URN-1',
      { _id: 'cycle1', cycleNo: 2 } as any,
      { allowCertFallback: true },
    );

    expect(rows).toHaveLength(0);
  });
});
