import { labelize } from './format';

const toOptions = (values) => values.map((value) => ({ value, label: labelize(value) }));

export const GENDER_OPTIONS = toOptions(['MALE', 'FEMALE', 'OTHER']);
export const BLOOD_GROUP_OPTIONS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((v) => ({ value: v, label: v }));
export const APPOINTMENT_TYPE_OPTIONS = [
  { value: 'CONSULTATION', label: 'Consultation' },
  { value: 'FOLLOW_UP', label: 'Follow-up' },
];
export const ROOM_TYPE_OPTIONS = toOptions(['GENERAL', 'SEMI_PRIVATE', 'PRIVATE', 'ICU']);
export const DISCHARGE_CONDITION_OPTIONS = [
  { value: 'RECOVERED', label: 'Recovered' },
  { value: 'IMPROVED', label: 'Improved' },
  { value: 'REFERRED', label: 'Referred elsewhere' },
  { value: 'AGAINST_ADVICE', label: 'Left against medical advice' },
  { value: 'DECEASED', label: 'Deceased' },
];
export const ACTIVE_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];
export const ROLE_OPTIONS = [
  { value: 'ADMIN', label: 'Administrator' },
  { value: 'DOCTOR', label: 'Doctor' },
  { value: 'STAFF', label: 'Staff' },
];
export const LOGO_POSITION_OPTIONS = toOptions(['LEFT', 'CENTER', 'RIGHT']);
export const BILLING_UNIT_OPTIONS = [
  { value: 'FIXED', label: 'One-time (flat)' },
  { value: 'PER_HOUR', label: 'Per hour' },
  { value: 'PER_DAY', label: 'Per day' },
  { value: 'PER_UNIT', label: 'Per unit / item' },
];
export const CHARGE_CATEGORY_OPTIONS = [
  { value: 'SERVICE', label: 'Service / equipment' },
  { value: 'TEST', label: 'Lab test / scan' },
  { value: 'MEDICATION', label: 'Medication' },
  { value: 'OTHER', label: 'Extra / other' },
];
export const PAYMENT_METHOD_OPTIONS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI / QR' },
  { value: 'CARD', label: 'Card' },
  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
];
export const TRANSACTION_SOURCE_OPTIONS = [
  { value: 'APPOINTMENT', label: 'OPD Fee' },
  { value: 'IPD_INTERIM', label: 'IPD Interim' },
  { value: 'IPD_DISCHARGE', label: 'IPD Final' },
];
export const TRANSACTION_STATUS_OPTIONS = [
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'VOIDED', label: 'Voided' },
];
