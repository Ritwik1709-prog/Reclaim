import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import * as uploadController from '../controllers/uploadController.js';
import { requireAuth } from '../middleware/auth.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.UPLOAD_MAX_BYTES,
    files: 1
  }
});

export const uploadRouter = Router();

uploadRouter.post('/images', requireAuth, upload.single('image'), uploadController.uploadImage);
uploadRouter.get('/public/:fileId', uploadController.getPublicImage);
uploadRouter.get('/private/:fileId', requireAuth, uploadController.getPrivateImage);
