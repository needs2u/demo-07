import { resolveImageUrl } from '../../../api/client';

export const DEFAULT_RENTAL_IMAGES = {
  'House': 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80',
  'Apartment': 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80',
  'PG/Hostel': 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
  'PG / Hostel': 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
  'Villa': 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=800&q=80',
  'Commercial Space': 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80',
  'Commercial': 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80',
  'Warehouse': 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=800&q=80',
  'Coworking': 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=800&q=80',
  'default': 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80',
};

export function getPropertyImage(property, index = 0) {
  if (!property) return DEFAULT_RENTAL_IMAGES.default;
  
  let imagesArray = property.images;
  if (typeof imagesArray === 'string') {
    try {
      imagesArray = JSON.parse(imagesArray);
    } catch (e) {
      imagesArray = [imagesArray];
    }
  }

  let rawUrl = null;
  if (Array.isArray(imagesArray) && imagesArray.length > index && imagesArray[index]) {
    rawUrl = imagesArray[index];
  } else if (Array.isArray(imagesArray) && imagesArray.length > 0 && imagesArray[0]) {
    rawUrl = imagesArray[0];
  } else if (typeof property.image === 'string' && property.image) {
    rawUrl = property.image;
  }

  if (rawUrl) {
    if (typeof rawUrl === 'object' && rawUrl.uri) {
      rawUrl = rawUrl.uri;
    }
    if (typeof rawUrl === 'string' && rawUrl.trim()) {
      const resolved = resolveImageUrl(rawUrl);
      if (resolved) return resolved;
    }
  }

  const type = property.type || property.propertyType || 'Apartment';
  return DEFAULT_RENTAL_IMAGES[type] || DEFAULT_RENTAL_IMAGES.default;
}

export function getPropertyImages(property) {
  if (!property) return [DEFAULT_RENTAL_IMAGES.default];

  let imagesArray = property.images;
  if (typeof imagesArray === 'string') {
    try {
      imagesArray = JSON.parse(imagesArray);
    } catch (e) {
      imagesArray = [imagesArray];
    }
  }

  if (Array.isArray(imagesArray) && imagesArray.length > 0) {
    const list = imagesArray.map((img) => {
      const u = typeof img === 'object' && img?.uri ? img.uri : img;
      return typeof u === 'string' ? (resolveImageUrl(u) || u) : null;
    }).filter(Boolean);
    if (list.length > 0) return list;
  }

  return [getPropertyImage(property)];
}
