import { apiRequest } from '../lib/apiClient';

export interface UploadedImageMeta {
  fileId: string;
  visibility: 'public' | 'private';
  url?: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
}

export const uploadService = {
  async uploadImage(file: File, visibility: 'public' | 'private' = 'public') {
    const formData = new FormData();
    formData.append('image', file);
    return apiRequest<{ file: UploadedImageMeta }>(`/uploads/images?visibility=${visibility}`, {
      method: 'POST',
      body: formData
    });
  }
};
