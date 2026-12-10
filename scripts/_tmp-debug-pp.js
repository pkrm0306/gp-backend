const { MongoClient, ObjectId } = require('mongodb');

(async () => {
  const client = new MongoClient(process.env.MONGODB_URI || process.env.MONGO_URI);
  await client.connect();
  const db = client.db();
  const urn = 'URN-20260910071030';

  const product = await db.collection('products').findOne(
    { urnNo: urn },
    { projection: { urnStatus: 1, productRenewStatus: 1, vendorId: 1 } },
  );

  const OPEN = new Set(['in_progress', 'in-progress', 'open', 'active', 'pending', 'started']);
  const streams = await db
    .collection('doc_streams')
    .find({ urnNo: urn, processType: 'initial', renewalCycleId: null, latestVersionNo: { $gt: 0 } })
    .toArray();
  const versions = await db
    .collection('doc_versions')
    .find({ streamId: { $in: streams.map((s) => s._id) }, action: { $ne: 'deleted' } })
    .toArray();
  const cycleIds = [
    ...new Set(
      versions.map((v) => (v.renewalCycleId ? String(v.renewalCycleId) : '')).filter(Boolean),
    ),
  ];
  const cycles = await db
    .collection('renewal_cycles')
    .find({
      _id: {
        $in: cycleIds.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id)),
      },
    })
    .project({ status: 1 })
    .toArray();
  const open = new Set(
    cycles
      .filter((c) => OPEN.has(String(c.status || '').toLowerCase()))
      .map((c) => String(c._id)),
  );
  const filtered = versions.filter((v) => {
    const cid = v.renewalCycleId ? String(v.renewalCycleId) : '';
    return !cid || !open.has(cid);
  });
  const certRows = await db
    .collection('all_product_documents')
    .find({ urnNo: urn })
    .project({ productDocumentId: 1, historyHidden: 1, isDeleted: 1, documentForm: 1, documentOriginalName: 1 })
    .toArray();
  const hh = new Set(
    certRows.filter((r) => r.historyHidden === true).map((r) => Number(r.productDocumentId)),
  );
  const tipByStream = new Map();
  for (const v of filtered) {
    const pid = Number(v.productDocumentId);
    if (hh.has(pid)) continue;
    const key = String(v.streamId);
    tipByStream.set(key, Math.max(tipByStream.get(key) || 0, Number(v.versionNo)));
  }
  const allowPids = new Set();
  for (const v of filtered) {
    if (Number(v.versionNo) !== tipByStream.get(String(v.streamId))) continue;
    const pid = Number(v.productDocumentId);
    if (hh.has(pid)) continue;
    allowPids.add(pid);
  }

  // What live lookup returns (isDeleted != true)
  const livePP = await db
    .collection('all_product_documents')
    .find({
      urnNo: urn,
      documentForm: 'product_performance',
      isDeleted: { $ne: true },
    })
    .project({ productDocumentId: 1, documentOriginalName: 1 })
    .toArray();

  // What restore loads
  const restored = await db
    .collection('all_product_documents')
    .find({
      urnNo: urn,
      productDocumentId: { $in: [...allowPids] },
      historyHidden: { $ne: true },
    })
    .project({ productDocumentId: 1, documentForm: 1, isDeleted: 1, documentOriginalName: 1 })
    .toArray();

  const restoredPP = restored.filter((d) => d.documentForm === 'product_performance');

  console.log(
    JSON.stringify(
      {
        product,
        open: [...open],
        allowPP: restoredPP.map((d) => ({
          pid: d.productDocumentId,
          del: d.isDeleted,
          name: d.documentOriginalName,
        })),
        livePP,
        allowPidCount: allowPids.size,
      },
      null,
      2,
    ),
  );
  await client.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
