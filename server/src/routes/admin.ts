import { Router } from 'express';
import { listCustomers, getCustomer, getDashboard } from '../controllers/admin.js';

export const adminReports = Router();

adminReports.get('/customers', listCustomers);

adminReports.get('/customers/:id', getCustomer);

adminReports.get('/dashboard', getDashboard);
