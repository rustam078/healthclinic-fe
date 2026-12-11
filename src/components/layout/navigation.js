import { BedDouble, CalendarDays, IndianRupee, LayoutDashboard, Settings, Users } from 'lucide-react';

/** Main navigation items mapped to backend RolePermission modules. */
export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, module: 'DASHBOARD', end: true },
  { to: '/appointments', label: 'Appointment', icon: CalendarDays, module: 'APPOINTMENT' },
  { to: '/ipd', label: 'IPD', icon: BedDouble, module: 'IPD' },
  { to: '/revenue', label: 'Revenue', icon: IndianRupee, module: 'REVENUE' },
  { to: '/patients', label: 'Patient', icon: Users, module: 'PATIENT' },
  { to: '/settings', label: 'Settings', icon: Settings, module: 'SETTINGS' },
];
