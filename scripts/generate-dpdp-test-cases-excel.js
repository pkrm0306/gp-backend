"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Generates Excel test-case workbook for Grievance + Account Deletion modules.
 * Run: npx ts-node -r tsconfig-paths/register scripts/generate-dpdp-test-cases-excel.ts
 */
var path = require("path");
var exceljs_1 = require("exceljs");
var rows = [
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
        expected: 'softDeleteAccountAfterDeletionRequest called; status Completed; notify completed',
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
function main() {
    return __awaiter(this, void 0, void 0, function () {
        var wb, summary, automated, grievance, adr, sheet, _i, rows_1, r, byModule, _loop_1, _a, _b, moduleName, outDir, outPath;
        return __generator(this, function (_c) {
            switch (_c.label) {
                case 0:
                    wb = new exceljs_1.default.Workbook();
                    wb.creator = 'GreenPro QA';
                    wb.created = new Date();
                    summary = wb.addWorksheet('Summary');
                    summary.columns = [
                        { header: 'Metric', key: 'metric', width: 40 },
                        { header: 'Value', key: 'value', width: 20 },
                    ];
                    automated = rows.filter(function (r) { return r.automated === 'Yes'; }).length;
                    grievance = rows.filter(function (r) { return r.module === 'Grievance'; }).length;
                    adr = rows.filter(function (r) { return r.module === 'Account Deletion'; }).length;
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
                            value: 'apis/src/grievances/grievances.service.spec.ts; apis/src/account-deletion/account-deletion.service.spec.ts',
                        },
                        {
                            metric: 'Run command',
                            value: "npm test -- --testPathPattern='(grievances.service|account-deletion.service).spec'",
                        },
                    ]);
                    styleHeader(summary);
                    sheet = wb.addWorksheet('Test Cases');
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
                    for (_i = 0, rows_1 = rows; _i < rows_1.length; _i++) {
                        r = rows_1[_i];
                        sheet.addRow(__assign(__assign({}, r), { status: r.automated === 'Yes' ? 'Automated' : 'Not Run', executedBy: '', executedOn: '', actual: '', comments: '' }));
                    }
                    styleHeader(sheet);
                    sheet.autoFilter = {
                        from: { row: 1, column: 1 },
                        to: { row: 1, column: sheet.columnCount },
                    };
                    byModule = wb.addWorksheet('By Module');
                    byModule.columns = [
                        { header: 'Module', key: 'module', width: 22 },
                        { header: 'Count', key: 'count', width: 10 },
                        { header: 'Automated', key: 'auto', width: 12 },
                        { header: 'Manual', key: 'manual', width: 12 },
                    ];
                    _loop_1 = function (moduleName) {
                        var subset = rows.filter(function (r) { return r.module === moduleName; });
                        byModule.addRow({
                            module: moduleName,
                            count: subset.length,
                            auto: subset.filter(function (r) { return r.automated === 'Yes'; }).length,
                            manual: subset.filter(function (r) { return r.automated === 'No'; }).length,
                        });
                    };
                    for (_a = 0, _b = ['Grievance', 'Account Deletion']; _a < _b.length; _a++) {
                        moduleName = _b[_a];
                        _loop_1(moduleName);
                    }
                    styleHeader(byModule);
                    outDir = path.join(__dirname, '..', 'docs');
                    outPath = path.join(outDir, 'DPDP-Grievance-Account-Deletion-Test-Cases.xlsx');
                    return [4 /*yield*/, wb.xlsx.writeFile(outPath)];
                case 1:
                    _c.sent();
                    // eslint-disable-next-line no-console
                    console.log("Wrote ".concat(outPath, " (").concat(rows.length, " cases)"));
                    return [2 /*return*/];
            }
        });
    });
}
function styleHeader(ws) {
    var row = ws.getRow(1);
    row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    row.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF15803D' },
    };
    row.alignment = { vertical: 'middle', wrapText: true };
    row.height = 22;
}
main().catch(function (err) {
    console.error(err);
    process.exit(1);
});
