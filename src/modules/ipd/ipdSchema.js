import { z } from 'zod';
import {
  optionalText, requiredChoice, requiredDate, requiredId, requiredText,
} from '../../utils/validation';
import { isoDateTime } from '../../utils/format';

export const admissionSchema = z.object({
  patientId: requiredId('Patient'),
  bedId: requiredId('Bed'),
  admittedAt: requiredDate('Admission date and time'),
  reason: requiredText('Reason for admission'),
});

export function toAdmissionForm(admission, overrides = {}) {
  return {
    patientId: admission?.patientId ? String(admission.patientId) : '',
    bedId: admission?.bedId ? String(admission.bedId) : '',
    admittedAt: admission?.admittedAt?.slice(0, 16) || isoDateTime(),
    reason: admission?.reason || '',
    ...overrides,
  };
}

export function transferSchema(currentBedId, minStartedAt) {
  return z.object({
    bedId: requiredId('Target bed').refine((v) => v !== String(currentBedId), 'Select a different bed to shift the patient'),
    transferredAt: requiredDate('Transfer date and time').refine(
      (value) => !minStartedAt || value >= minStartedAt.slice(0, 16),
      'Transfer cannot be before the current bed stay started',
    ),
    note: optionalText('Note', 500),
  });
}

export function dischargeSchema(minAt) {
  return z.object({
    dischargedAt: requiredDate('Discharge date and time').refine((value) => value >= minAt.slice(0, 16), 'Discharge cannot be before admission or last bed shift'),
    dischargeCondition: requiredChoice('Condition at discharge'),
    dischargeSummary: requiredText('Discharge summary', 2000),
    discountAmount: z.union([
      z.literal(''),
      z.coerce.number({ message: 'Enter a valid discount' }).min(0, 'Discount cannot be negative'),
    ]).optional(),
    paymentMethod: requiredChoice('Payment method'),
    paymentReference: optionalText('Payment reference', 100),
  });
}
