import { z } from 'zod';
import {
  optionalPhone, optionalText, requiredChoice, requiredDate, requiredPhone, requiredText,
} from '../../utils/validation';
import { isoDate } from '../../utils/format';

export const patientSchema = z.object({
  fullName: requiredText('Patient name', 100),
  emergencyContactName: requiredText('Parent name', 100),
  phone: requiredPhone(),
  dateOfBirth: requiredDate('Date of birth or age').refine((value) => value < isoDate(), 'Date of birth must be in the past'),
  gender: requiredChoice('Gender'),
  bloodGroup: optionalText('Blood group', 5),
  emergencyContactPhone: optionalPhone(),
  address: requiredText('Address', 50),
  status: z.string().optional(),
});

const FIELDS = Object.keys(patientSchema.shape);

/** API patient -> form values (nulls become empty strings). */
export function toPatientForm(patient, overrides = {}) {
  const values = Object.fromEntries(FIELDS.map((field) => [field, patient?.[field] ?? '']));
  return { ...values, status: patient?.status || 'ACTIVE', ...overrides };
}
