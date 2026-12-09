import { Router } from 'express';
import { health, readiness } from '../controllers/healthController.js';
import { adminRouter } from './adminRoutes.js';
import { authRouter } from './authRoutes.js';
import { claimRouter } from './claimRoutes.js';
import { matchRouter } from './matchRoutes.js';
import { notificationRouter } from './notificationRoutes.js';
import { recoveryRouter } from './recoveryRoutes.js';
import { reportRouter } from './reportRoutes.js';
import { uploadRouter } from './uploadRoutes.js';

export const apiV1Router = Router();

apiV1Router.get('/health', health);
apiV1Router.get('/ready', readiness);
apiV1Router.use('/auth', authRouter);
apiV1Router.use('/reports', reportRouter);
apiV1Router.use('/matches', matchRouter);
apiV1Router.use('/claims', claimRouter);
apiV1Router.use('/recoveries', recoveryRouter);
apiV1Router.use('/notifications', notificationRouter);
apiV1Router.use('/uploads', uploadRouter);
apiV1Router.use('/admin', adminRouter);
