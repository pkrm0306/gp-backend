"use strict";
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
 * One-time migration for summit CMS tab shapes.
 *
 * Usage (from project root):
 *   pnpm exec ts-node -r tsconfig-paths/register scripts/migrate-summit-cms-sections.ts
 */
var core_1 = require("@nestjs/core");
var app_module_1 = require("../src/app.module");
var mongoose_1 = require("@nestjs/mongoose");
var summit_schema_1 = require("../src/summits/schemas/summit.schema");
var summit_cms_sections_util_1 = require("../src/summits/utils/summit-cms-sections.util");
function migrateSummit(doc) {
    return __awaiter(this, void 0, void 0, function () {
        var changed, highlights, focusedAreas, eventOutcomes, agenda;
        var _a, _b, _c, _d, _e;
        return __generator(this, function (_f) {
            switch (_f.label) {
                case 0:
                    changed = false;
                    highlights = (0, summit_cms_sections_util_1.mapHighlightsFromDoc)(doc);
                    if (JSON.stringify((_a = doc.highlights) !== null && _a !== void 0 ? _a : []) !== JSON.stringify(highlights)) {
                        doc.highlights = highlights;
                        changed = true;
                    }
                    focusedAreas = (0, summit_cms_sections_util_1.mapFocusedAreasFromDoc)(doc);
                    if (JSON.stringify((_b = doc.focusedAreas) !== null && _b !== void 0 ? _b : []) !== JSON.stringify(focusedAreas) ||
                        ((_c = doc.areaPoints) !== null && _c !== void 0 ? _c : []).length > 0) {
                        doc.focusedAreas = focusedAreas;
                        doc.areaPoints = [];
                        changed = true;
                    }
                    eventOutcomes = (0, summit_cms_sections_util_1.mapEventOutcomesFromDoc)(doc);
                    if (JSON.stringify((_d = doc.eventOutcomes) !== null && _d !== void 0 ? _d : []) !== JSON.stringify(eventOutcomes)) {
                        doc.eventOutcomes = eventOutcomes;
                        changed = true;
                    }
                    agenda = (0, summit_cms_sections_util_1.mapAgendaFromDoc)(doc);
                    if (((_e = doc.agendaPoints) !== null && _e !== void 0 ? _e : []).length === 0 &&
                        agenda.points.length > 0) {
                        doc.agendaTitle = agenda.title;
                        doc.agendaPoints = agenda.points;
                        doc.agenda = { title: agenda.title, content: '' };
                        changed = true;
                    }
                    if (!changed) return [3 /*break*/, 2];
                    return [4 /*yield*/, doc.save()];
                case 1:
                    _f.sent();
                    _f.label = 2;
                case 2: return [2 /*return*/, changed];
            }
        });
    });
}
function main() {
    return __awaiter(this, void 0, void 0, function () {
        var app, summitModel, docs, migrated, _i, docs_1, doc;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, core_1.NestFactory.createApplicationContext(app_module_1.AppModule, {
                        logger: ['error', 'warn', 'log'],
                    })];
                case 1:
                    app = _a.sent();
                    _a.label = 2;
                case 2:
                    _a.trys.push([2, , 8, 10]);
                    summitModel = app.get((0, mongoose_1.getModelToken)(summit_schema_1.Summit.name));
                    return [4 /*yield*/, summitModel.find({ deletedAt: null }).exec()];
                case 3:
                    docs = _a.sent();
                    migrated = 0;
                    _i = 0, docs_1 = docs;
                    _a.label = 4;
                case 4:
                    if (!(_i < docs_1.length)) return [3 /*break*/, 7];
                    doc = docs_1[_i];
                    return [4 /*yield*/, migrateSummit(doc)];
                case 5:
                    if (_a.sent()) {
                        migrated += 1;
                        console.log("Migrated summit ".concat(doc._id.toString(), " (").concat(doc.title, ")"));
                    }
                    _a.label = 6;
                case 6:
                    _i++;
                    return [3 /*break*/, 4];
                case 7:
                    console.log("Done. Migrated ".concat(migrated, " of ").concat(docs.length, " summits."));
                    return [3 /*break*/, 10];
                case 8: return [4 /*yield*/, app.close()];
                case 9:
                    _a.sent();
                    return [7 /*endfinally*/];
                case 10: return [2 /*return*/];
            }
        });
    });
}
void main();
