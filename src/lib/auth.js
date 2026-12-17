import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export const ROLE_LABEL = { dapur: 'Dapur mitra', petani: 'Petani', driver: 'Driver', operator: 'Operator rumah maggot', admin: 'Admin' };
export const STATUS_LABEL = { menunggu: 'Menunggu verifikasi', aktif: 'Aktif', ditolak: 'Ditolak', nonaktif: 'Nonaktif' };
export const SELF_ROLES = ['dapur', 'petani', 'driver'];
