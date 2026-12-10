/* js/v2.js — واجهة توافق للوحدات اللي بتنادي QM.v2 (keys.js والشاشات)
   المنطق نفسه في وحداته: director.js / hr.js / training.js / escalation.js / ensure.js / v2-events.js */
import { appState } from './state.js';
import { analyze, buildPlan, pickOwner, deptByKey, renderDirector, questionFor } from './director.js';
import { perf, suggestPen, deptLoad, renderHR } from './hr.js';
import { renderTraining } from './training.js';
import { escalation, escalationSettingsSection } from './escalation.js';
import { ensure } from './ensure.js';
import { mountV2Events } from './v2-events.js';

const v2 = Object.assign(appState, {
  analyze, buildPlan, pickOwner, deptByKey, perf, suggestPen, deptLoad, escalation,
  renderDirector, renderHR, renderTraining, ensure, questionFor,
  settingsSection: escalationSettingsSection
});

mountV2Events();
window.QM.v2 = v2;
export { v2 };

