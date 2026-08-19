import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: 'customer' | 'admin';
  phone?: string;
  walletBalance: number;
  rewardCoins: number;
  location?: {
    lat: number;
    lng: number;
    address: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema: Schema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    phone: { type: String },
    walletBalance: { type: Number, default: 0 },
    rewardCoins: { type: Number, default: 0 },
    location: {
      lat: { type: Number },
      lng: { type: Number },
      address: { type: String }
    }
  },
  { timestamps: true }
);

export default mongoose.model<IUser>('User', UserSchema);
