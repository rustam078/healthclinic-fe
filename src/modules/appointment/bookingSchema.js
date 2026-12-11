import { z } from 'zod';
import {
  requiredChoice, requiredDate, requiredPhone, requiredText, toPayload,
} from '../../utils/validation';
import { isoDate } from '../../utils/format';

const optionalVital = (label, min, max, decimals, unit) => {
  const factor = 10 ** decimals;
  return z.union([
    z.literal(''),
    z.coerce.number({ message: `${label} must be a number` })
      .min(min, `${label} must be at least ${min} ${unit}`)
      .max(max, `${label} must be at most ${max} ${unit}`)
      .refine((v) => Math.abs(v * factor - Math.round(v * factor)) < 1e-6,
        `${label} can have at most ${decimals} decimal ${decimals === 1 ? 'place' : 'places'}`),
  ]).optional();
};

export const maxBookingDate = () => {
  const now = new Date();
  return isoDate(new Date(now.getFullYear(), now.getMonth() + 2, 0));
};

export const bookingSchema = z.object({
  phone: requiredPhone(),
  fullName: requiredText('Name', 100),
  emergencyContactName: requiredText('Parent name', 100),
  gender: requiredChoice('Sex'),
  dateOfBirth: z.string().optional().refine((value) => !value || value <= isoDate(), 'Date of birth cannot be in the future'),
  address: requiredText('Address', 50),
  appointmentDate: requiredDate('Date')
    .refine((value) => value >= isoDate(), 'Date cannot be in the past')
    .refine((value) => value <= maxBookingDate(), 'Bookings are only open for this month and next month'),
  weightKg: optionalVital('Weight', 0.1, 500, 2, 'kg'),
  temperatureF: optionalVital('Temperature', 80, 115, 1, '°F'),
});

export const emptyBooking = () => ({
  phone: '',
  fullName: '',
  emergencyContactName: '',
  gender: '',
  dateOfBirth: '',
  address: '',
  appointmentDate: isoDate(),
  weightKg: '',
  temperatureF: '',
});

/** Booking request: an existing patient (with any corrections) or a new patient, plus date and optional vitals. */
export function toBookingPayload(values, selectedPatientId) {
  const { appointmentDate, weightKg, temperatureF, ...patient } = values;
  return {
    patientId: selectedPatientId || null,
    appointmentDate,
    ...toPayload({ weightKg, temperatureF }),
    patient: toPayload(patient),
  };
}

/** Form values from a patient picked in the mobile-number lookup. */
export function fromPatient(patient) {
  return {
    phone: patient.phone,
    fullName: patient.fullName,
    emergencyContactName: patient.emergencyContactName || '',
    gender: patient.gender,
    dateOfBirth: patient.dateOfBirth || '',
    address: patient.address || '',
  };
}
