// Departments from "Philippine Hospital Departments & Duty Calendar Logic".
// Department sets the default cycle and weekend behavior; the user can change both in onboarding.
import type { Cycle, WeekendMode } from './rotation.ts';

export type Department = {
  code: string;
  name: string;
  group: 'Core (24/7)' | 'Specialty' | 'Diagnostic & Outpatient';
  defaultCycle: Cycle;
  weekendMode: WeekendMode;
  autoCycle: boolean; // false = no generated cycle, user adds duties by hand
  shiftMode?: 'amPm'; // 12-hour AM/PM shifts instead of a PRE/DUTY/POST cycle
};

const Q3: Cycle = { pre: 1, duty: 1, post: 1 }; // Every 3 days: PRE → DUTY → POST
// "Every 3 or 4 days" departments default to Q3; onboarding offers Q4 { pre: 2, duty: 1, post: 1 }.

export const DEPARTMENTS: Department[] = [
  { code: 'IM', name: 'Internal Medicine', group: 'Core (24/7)', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },
  { code: 'GS', name: 'General Surgery', group: 'Core (24/7)', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },
  { code: 'PEDIA', name: 'Pediatrics', group: 'Core (24/7)', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },
  { code: 'OBGYN', name: 'Obstetrics and Gynecology', group: 'Core (24/7)', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },
  { code: 'EM', name: 'Emergency Medicine', group: 'Core (24/7)', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true, shiftMode: 'amPm' },
  { code: 'ANES', name: 'Anesthesiology', group: 'Core (24/7)', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },
  { code: 'ORTHO', name: 'Orthopedics', group: 'Core (24/7)', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },
  { code: 'FCM', name: 'Family & Community Medicine', group: 'Core (24/7)', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },

  { code: 'NEURO', name: 'Neurosciences', group: 'Specialty', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },
  { code: 'ENT', name: 'Otolaryngology – Head & Neck', group: 'Specialty', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },
  { code: 'OPHTHA', name: 'Ophthalmology', group: 'Specialty', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },
  { code: 'URO', name: 'Urology', group: 'Specialty', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },
  { code: 'PSYCH', name: 'Psychiatry / Behavioral Medicine', group: 'Specialty', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },
  { code: 'TCVS', name: 'Cardiovascular / Thoracic Surgery', group: 'Specialty', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },

  { code: 'PATHO', name: 'Pathology & Laboratory Medicine', group: 'Diagnostic & Outpatient', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },
  { code: 'RADIO', name: 'Radiology', group: 'Diagnostic & Outpatient', defaultCycle: Q3, weekendMode: 'continuous', autoCycle: true },
  { code: 'NUCMED', name: 'Nuclear Medicine', group: 'Diagnostic & Outpatient', defaultCycle: Q3, weekendMode: 'noWeekend', autoCycle: true },
  { code: 'RADONC', name: 'Radiation Oncology', group: 'Diagnostic & Outpatient', defaultCycle: Q3, weekendMode: 'noWeekend', autoCycle: true },
  { code: 'DERMA', name: 'Dermatology', group: 'Diagnostic & Outpatient', defaultCycle: Q3, weekendMode: 'noSunday', autoCycle: true },
  { code: 'REHAB', name: 'Physical Medicine & Rehabilitation', group: 'Diagnostic & Outpatient', defaultCycle: Q3, weekendMode: 'noWeekend', autoCycle: true },
  { code: 'DENTAL', name: 'Hospital Dentistry / Oral Surgery', group: 'Diagnostic & Outpatient', defaultCycle: Q3, weekendMode: 'noWeekend', autoCycle: true },
  { code: 'OCCMED', name: 'Occupational & Industrial Medicine', group: 'Diagnostic & Outpatient', defaultCycle: Q3, weekendMode: 'noWeekend', autoCycle: true },
  { code: 'OPD', name: 'Outpatient Department', group: 'Diagnostic & Outpatient', defaultCycle: Q3, weekendMode: 'noWeekend', autoCycle: true },
];
