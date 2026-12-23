import cloudinary from '../config/cloudinary.js';

export async function uploadAvatar(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: 'Please select an image to upload.'
      });
    }

    if (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      return res.status(500).json({
        message: 'Cloudinary is not configured on the server.'
      });
    }

    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'taskflow/avatars',
          resource_type: 'image',
          transformation: [
            { width: 500, height: 500, crop: 'limit' },
            { quality: 'auto' },
            { fetch_format: 'auto' }
          ]
        },
        (error, uploadedImage) => {
          if (error) reject(error);
          else resolve(uploadedImage);
        }
      );

      stream.end(req.file.buffer);
    });

    req.user.avatarUrl = result.secure_url;
    await req.user.save();

    return res.json({
      message: 'Profile photo uploaded successfully.',
      avatarUrl: result.secure_url
    });
  } catch (error) {
    console.error('Avatar upload error:', error);

    return res.status(500).json({
      message: 'Could not upload profile photo. Please try again.'
    });
  }
}