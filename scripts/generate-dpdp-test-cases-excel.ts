/**
 * Generates Excel test-case workbook for Grievance + Account Deletion modules.
 * Run: npx ts-node -r tsconfig-paths/register scripts/generate-dpdp-test-cases-excel.ts
 */
import * as path from 'path';
import ExcelJS from 'exceljs';

type CaseRow = {
  id: string;
  module: string;
  area: string;
  title: string;
  preconditions: string;
  steps: string;
  expected: string;
  type: 'Unit' | 'Functional' | 'Integration';
  automated: 'Yes' | 'No';
  specRef: string;
  priority: 'P0' | 'P1' | 'P2';
};

const rows: CaseRow[] = [
  // —— Grievance ——
  {
    id: 'GRV-UT-001',
    module: 'Grievance',
    area: 'Vendor – List',
    title: 'List grievances for valid vendor',
    preconditions: 'Vendor authenticated; grievances exist for vendor',
    steps: 'Call findAllForVendor(vendorId)',
    expected: 'Returns grievances sorted for that vendor only',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › findAllForVendor',
    priority: 'P0',
  },
  {
    id: 'GRV-UT-002',
    module: 'Grievance',
    area: 'Vendor – List',
    title: 'Reject invalid vendor id on list',
    preconditions: 'None',
    steps: 'Call findAllForVendor with non-ObjectId',
    expected: 'BadRequestException',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › findAllForVendor',
    priority: 'P1',
  },
  {
    id: 'GRV-UT-003',
    module: 'Grievance',
    area: 'Vendor – View',
    title: 'Get own grievance by id',
    preconditions: 'Grievance belongs to vendor',
    steps: 'Call findOneForVendor(id, vendorId)',
    expected: 'Returns grievance document',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › findOneForVendor',
    priority: 'P0',
  },
  {
    id: 'GRV-UT-004',
    module: 'Grievance',
    area: 'Vendor – View',
    title: 'Not found when grievance missing / wrong vendor',
    preconditions: 'No matching row',
    steps: 'Call findOneForVendor',
    expected: 'NotFoundException',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › findOneForVendor',
    priority: 'P0',
  },
  {
    id: 'GRV-UT-005',
    module: 'Grievance',
    area: 'Vendor – Create',
    title: 'Create Pending grievance and notify',
    preconditions: 'Vendor authenticated',
    steps: 'createForVendor with category/subject/description/attachment',
    expected: 'Status Pending; fields trimmed; notifyGrievanceCreated called',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › createForVendor',
    priority: 'P0',
  },
  {
    id: 'GRV-UT-006',
    module: 'Grievance',
    area: 'Vendor – Create',
    title: 'Create without optional attachment',
    preconditions: 'Vendor authenticated',
    steps: 'createForVendor without attachment',
    expected: 'Attachment omitted from document',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › createForVendor',
    priority: 'P2',
  },
  {
    id: 'GRV-UT-007',
    module: 'Grievance',
    area: 'Admin – List',
    title: 'Paginated admin list with vendor name',
    preconditions: 'Admin with grievances:view; manufacturer row exists',
    steps: 'findAllForAdmin with status filter',
    expected: 'items include vendorName; total/totalPages set',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › findAllForAdmin',
    priority: 'P0',
  },
  {
    id: 'GRV-UT-008',
    module: 'Grievance',
    area: 'Admin – List',
    title: 'Admin list search/category/date filters',
    preconditions: 'None',
    steps: 'findAllForAdmin with search, category, from, to',
    expected: 'Query accepted; empty page returned safely',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › findAllForAdmin',
    priority: 'P1',
  },
  {
    id: 'GRV-UT-009',
    module: 'Grievance',
    area: 'Admin – View',
    title: 'Admin get grievance with vendor contact',
    preconditions: 'Grievance + manufacturer exist',
    steps: 'findOneForAdmin(id)',
    expected: 'vendorName / email / phone enriched',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › findOneForAdmin',
    priority: 'P0',
  },
  {
    id: 'GRV-UT-010',
    module: 'Grievance',
    area: 'Admin – Respond',
    title: 'First response → Responded + notify',
    preconditions: 'Grievance Pending with empty adminResponse',
    steps: 'respondForAdmin status=Responded with response text',
    expected: 'adminResponse saved; notifyGrievanceResponded',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › respondForAdmin',
    priority: 'P0',
  },
  {
    id: 'GRV-UT-011',
    module: 'Grievance',
    area: 'Admin – Respond',
    title: 'First response → Closed + notify closed',
    preconditions: 'Grievance Pending',
    steps: 'respondForAdmin status=Closed with response',
    expected: 'Closed; notifyGrievanceClosed',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › respondForAdmin',
    priority: 'P0',
  },
  {
    id: 'GRV-UT-012',
    module: 'Grievance',
    area: 'Admin – Respond',
    title: 'Close already-responded without changing text',
    preconditions: 'Status Responded with existing adminResponse',
    steps: 'respondForAdmin status=Closed',
    expected: 'Prior response unchanged; status Closed; notify closed',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › respondForAdmin',
    priority: 'P0',
  },
  {
    id: 'GRV-UT-013',
    module: 'Grievance',
    area: 'Admin – Respond',
    title: 'Reject empty first response',
    preconditions: 'Pending, no adminResponse',
    steps: 'respondForAdmin with blank adminResponse',
    expected: 'BadRequestException',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › respondForAdmin',
    priority: 'P0',
  },
  {
    id: 'GRV-UT-014',
    module: 'Grievance',
    area: 'Admin – Respond',
    title: 'Reject second reply when response exists',
    preconditions: 'adminResponse already set',
    steps: 'respondForAdmin status=Responded again',
    expected: 'BadRequestException already submitted',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › respondForAdmin',
    priority: 'P0',
  },
  {
    id: 'GRV-UT-015',
    module: 'Grievance',
    area: 'Admin – Respond',
    title: 'Reject update on Closed grievance',
    preconditions: 'Status Closed',
    steps: 'respondForAdmin',
    expected: 'BadRequestException already closed',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'grievances.service.spec.ts › respondForAdmin',
    priority: 'P0',
  },
  {
    id: 'GRV-FN-001',
    module: 'Grievance',
    area: 'Vendor UI',
    title: 'Vendor can raise grievance from Privacy & Compliance',
    preconditions: 'Active vendor login',
    steps: 'Open Raise Grievance → fill form → submit',
    expected: 'Request appears in vendor history with Pending',
    type: 'Functional',
    automated: 'No',
    specRef: 'Manual QA',
    priority: 'P0',
  },
  {
    id: 'GRV-FN-002',
    module: 'Grievance',
    area: 'Admin UI',
    title: 'Admin responds and vendor sees response',
    preconditions: 'Pending grievance in admin list',
    steps: 'Admin opens detail → submit response → vendor views drawer',
    expected: 'Status Responded/Closed; vendor sees adminResponse',
    type: 'Functional',
    automated: 'No',
    specRef: 'Manual QA',
    priority: 'P0',
  },

  // —— Account Deletion ——
  {
    id: 'ADR-UT-001',
    module: 'Account Deletion',
    area: 'Vendor – List',
    title: 'List deletion requests for vendor',
    preconditions: 'Vendor authenticated',
    steps: 'findAllForVendor(vendorId)',
    expected: 'Returns vendor requests only',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'account-deletion.service.spec.ts › findAllForVendor',
    priority: 'P0',
  },
  {
    id: 'ADR-UT-002',
    module: 'Account Deletion',
    area: 'Vendor – View',
    title: 'Get own deletion request',
    preconditions: 'Request belongs to vendor',
    steps: 'findOneForVendor',
    expected: 'Returns document',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'account-deletion.service.spec.ts › findOneForVendor',
    priority: 'P0',
  },
  {
    id: 'ADR-UT-003',
    module: 'Account Deletion',
    area: 'Vendor – View',
    title: 'Not found for missing request',
    preconditions: 'No row',
    steps: 'findOneForVendor',
    expected: 'NotFoundException',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'account-deletion.service.spec.ts › findOneForVendor',
    priority: 'P1',
  },
  {
    id: 'ADR-UT-004',
    module: 'Account Deletion',
    area: 'Vendor – Create',
    title: 'Create Requested deletion + notify',
    preconditions: 'No open Requested/Approved request',
    steps: 'createForVendor confirmed=true',
    expected: 'Status Requested; notifyAccountDeletionRequested',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'account-deletion.service.spec.ts › createForVendor',
    priority: 'P0',
  },
  {
    id: 'ADR-UT-005',
    module: 'Account Deletion',
    area: 'Vendor – Create',
    title: 'Block second open request',
    preconditions: 'Existing Requested or Approved request',
    steps: 'createForVendor again',
    expected: 'BadRequestException already have open request',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'account-deletion.service.spec.ts › createForVendor',
    priority: 'P0',
  },
  {
    id: 'ADR-UT-006',
    module: 'Account Deletion',
    area: 'Admin – List',
    title: 'Paginated admin list with vendor name',
    preconditions: 'Admin permission account-deletion:view',
    steps: 'findAllForAdmin',
    expected: 'items enriched with vendorName',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'account-deletion.service.spec.ts › findAllForAdmin',
    priority: 'P0',
  },
  {
    id: 'ADR-UT-007',
    module: 'Account Deletion',
    area: 'Admin – List',
    title: 'Admin filters (search/reason/dates)',
    preconditions: 'None',
    steps: 'findAllForAdmin with filters',
    expected: 'Query builds successfully',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'account-deletion.service.spec.ts › findAllForAdmin',
    priority: 'P1',
  },
  {
    id: 'ADR-UT-008',
    module: 'Account Deletion',
    area: 'Admin – Review',
    title: 'Approve Requested → Approved (no soft-delete yet)',
    preconditions: 'Status Requested',
    steps: 'reviewForAdmin status=Approved',
    expected: 'Approved; softDelete NOT called; notify approved',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'account-deletion.service.spec.ts › reviewForAdmin',
    priority: 'P0',
  },
  {
    id: 'ADR-UT-009',
    module: 'Account Deletion',
    area: 'Admin – Review',
    title: 'Reject Requested with remarks',
    preconditions: 'Status Requested',
    steps: 'reviewForAdmin status=Rejected + remarks',
    expected: 'Rejected; notify rejected',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'account-deletion.service.spec.ts › reviewForAdmin',
    priority: 'P0',
  },
  {
    id: 'ADR-UT-010',
    module: 'Account Deletion',
    area: 'Admin – Review',
    title: 'Reject requires remarks',
    preconditions: 'Status Requested',
    steps: 'reviewForAdmin Rejected with blank remarks',
    expected: 'BadRequestException',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'account-deletion.service.spec.ts › reviewForAdmin',
    priority: 'P0',
  },
  {
    id: 'ADR-UT-011',
    module: 'Account Deletion',
    area: 'Admin – Review / Soft-delete',
    title: 'Complete Approved → soft-delete account',
    preconditions: 'Status Approved',
    steps: 'reviewForAdmin status=Completed',
    expected:
      'softDeleteAccountAfterDeletionRequest called; status Completed; notify completed',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'account-deletion.service.spec.ts › reviewForAdmin',
    priority: 'P0',
  },
  {
    id: 'ADR-UT-012',
    module: 'Account Deletion',
    area: 'Admin – Review',
    title: 'Cannot Complete unless Approved',
    preconditions: 'Status Requested',
    steps: 'reviewForAdmin Completed',
    expected: 'BadRequestException; softDelete not called',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'account-deletion.service.spec.ts › reviewForAdmin',
    priority: 'P0',
  },
  {
    id: 'ADR-UT-013',
    module: 'Account Deletion',
    area: 'Admin – Review',
    title: 'Cannot approve non-Requested',
    preconditions: 'Status Approved',
    steps: 'reviewForAdmin Approved again',
    expected: 'BadRequestException',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'account-deletion.service.spec.ts › reviewForAdmin',
    priority: 'P1',
  },
  {
    id: 'ADR-UT-014',
    module: 'Account Deletion',
    area: 'Admin – Review',
    title: 'Block review when already Rejected/Completed',
    preconditions: 'Terminal status',
    steps: 'reviewForAdmin',
    expected: 'BadRequestException already terminal',
    type: 'Unit',
    automated: 'Yes',
    specRef: 'account-deletion.service.spec.ts › reviewForAdmin',
    priority: 'P0',
  },
  {
    id: 'ADR-CS-001',
    module: 'Account Deletion',
    area: 'Soft-delete outcomes',
    title: 'Certified products hidden on website after Complete',
    preconditions: 'Vendor has certified products; request Completed',
    steps: 'Browse public certified product list / passport / directory',
    expected: 'Products of soft-deleted vendor not displayed',
    type: 'Integration',
    automated: 'No',
    specRef: 'Case scenario #1 – website visibility filters',
    priority: 'P0',
  },
  {
    id: 'ADR-CS-002',
    module: 'Account Deletion',
    area: 'Soft-delete outcomes',
    title: 'Deleted account cannot login or access data',
    preconditions: 'Account Completed; vendor_status=0; sessions invalidated',
    steps: 'Attempt vendor login / refresh JWT / open portal APIs',
    expected: 'Access denied / inactive organization',
    type: 'Integration',
    automated: 'No',
    specRef: 'Case scenario #2 – auth gates',
    priority: 'P0',
  },
  {
    id: 'ADR-CS-003',
    module: 'Account Deletion',
    area: 'Soft-delete outcomes',
    title: 'Same email can register again after Complete',
    preconditions: 'Previous account soft-deleted; email freed',
    steps: 'Self-register vendor with same email (and phone)',
    expected: 'Registration succeeds; new manufacturer created',
    type: 'Integration',
    automated: 'No',
    specRef: 'Case scenario #3 – email reuse',
    priority: 'P0',
  },
  {
    id: 'ADR-FN-001',
    module: 'Account Deletion',
    area: 'Admin UI',
    title: 'Banner shows Requested/Approved/Rejected/Completed (no Total)',
    preconditions: 'Admin list page',
    steps: 'Open Account Deletion Requests',
    expected: 'Four status cards only; Total card absent',
    type: 'Functional',
    automated: 'No',
    specRef: 'Manual QA – admin banner',
    priority: 'P2',
  },
  {
    id: 'ADR-FN-002',
    module: 'Account Deletion',
    area: 'End-to-end workflow',
    title: 'Vendor request → Admin Approve → Complete',
    preconditions: 'Active vendor with products',
    steps: 'Vendor submits → Admin Approves → Admin Marks Completed',
    expected: 'Login blocked; products hidden; email reusable',
    type: 'Functional',
    automated: 'No',
    specRef: 'Manual E2E',
    priority: 'P0',
  },
];

async function main() {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'GreenPro QA';
  wb.created = new Date();

  const summary = wb.addWorksheet('Summary');
  summary.columns = [
    { header: 'Metric', key: 'metric', width: 40 },
    { header: 'Value', key: 'value', width: 20 },
  ];
  const automated = rows.filter((r) => r.automated === 'Yes').length;
  const grievance = rows.filter((r) => r.module === 'Grievance').length;
  const adr = rows.filter((r) => r.module === 'Account Deletion').length;
  summary.addRows([
    { metric: 'Document', value: 'DPDP Grievance & Account Deletion Test Cases' },
    { metric: 'Generated', value: new Date().toISOString() },
    { metric: 'Total test cases', value: rows.length },
    { metric: 'Grievance cases', value: grievance },
    { metric: 'Account Deletion cases', value: adr },
    { metric: 'Automated unit cases', value: automated },
    { metric: 'Manual / integration cases', value: rows.length - automated },
    {
      metric: 'Unit test files',
      value:
        'apis/src/grievances/grievances.service.spec.ts; apis/src/account-deletion/account-deletion.service.spec.ts',
    },
    {
      metric: 'Run command',
      value:
        "npm test -- --testPathPattern='(grievances.service|account-deletion.service).spec'",
    },
  ]);
  styleHeader(summary);

  const sheet = wb.addWorksheet('Test Cases');
  sheet.columns = [
    { header: 'Test Case ID', key: 'id', width: 14 },
    { header: 'Module', key: 'module', width: 18 },
    { header: 'Area', key: 'area', width: 26 },
    { header: 'Title', key: 'title', width: 52 },
    { header: 'Preconditions', key: 'preconditions', width: 40 },
    { header: 'Steps', key: 'steps', width: 44 },
    { header: 'Expected Result', key: 'expected', width: 48 },
    { header: 'Type', key: 'type', width: 14 },
    { header: 'Automated', key: 'automated', width: 12 },
    { header: 'Spec / Reference', key: 'specRef', width: 48 },
    { header: 'Priority', key: 'priority', width: 10 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Executed By', key: 'executedBy', width: 16 },
    { header: 'Executed On', key: 'executedOn', width: 14 },
    { header: 'Actual Result', key: 'actual', width: 30 },
    { header: 'Comments', key: 'comments', width: 24 },
  ];

  for (const r of rows) {
    sheet.addRow({
      ...r,
      status: r.automated === 'Yes' ? 'Automated' : 'Not Run',
      executedBy: '',
      executedOn: '',
      actual: '',
      comments: '',
    });
  }
  styleHeader(sheet);
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: sheet.columnCount },
  };

  const byModule = wb.addWorksheet('By Module');
  byModule.columns = [
    { header: 'Module', key: 'module', width: 22 },
    { header: 'Count', key: 'count', width: 10 },
    { header: 'Automated', key: 'auto', width: 12 },
    { header: 'Manual', key: 'manual', width: 12 },
  ];
  for (const moduleName of ['Grievance', 'Account Deletion']) {
    const subset = rows.filter((r) => r.module === moduleName);
    byModule.addRow({
      module: moduleName,
      count: subset.length,
      auto: subset.filter((r) => r.automated === 'Yes').length,
      manual: subset.filter((r) => r.automated === 'No').length,
    });
  }
  styleHeader(byModule);

  const outDir = path.join(__dirname, '..', 'docs');
  const outPath = path.join(
    outDir,
    'DPDP-Grievance-Account-Deletion-Test-Cases.xlsx',
  );
  await wb.xlsx.writeFile(outPath);
  // eslint-disable-next-line no-console
  console.log(`Wrote ${outPath} (${rows.length} cases)`);
}

function styleHeader(ws: ExcelJS.Worksheet) {
  const row = ws.getRow(1);
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  row.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF15803D' },
  };
  row.alignment = { vertical: 'middle', wrapText: true };
  row.height = 22;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
