import mongoose, { Schema, Document } from 'mongoose';

export interface IWorker extends Document {
  name: string;
  phone: string;
  subcategories: mongoose.Types.ObjectId[];
  rating: number;
  reviews: number;
  completedJobs: number;
  isAvailable: boolean;
  avatar: string;
  currentLocation?: {
    lat: number;
    lng: number;
  };
}

const WorkerSchema: Schema = new Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    subcategories: [{ type: Schema.Types.ObjectId, ref: 'Subcategory' }],
    rating: { type: Number, default: 0 },
    reviews: { type: Number, default: 0 },
    completedJobs: { type: Number, default: 0 },
    isAvailable: { type: Boolean, default: true },
    avatar: { type: String, required: true },
    currentLocation: {
      lat: { type: Number },
      lng: { type: Number }
    }
  },
  { timestamps: true }
);

export default mongoose.model<IWorker>('Worker', WorkerSchema);
