import mongoose, { Schema, Document } from 'mongoose';

export interface IBooking extends Document {
  userId: mongoose.Types.ObjectId;
  workerId?: mongoose.Types.ObjectId;
  subcategoryId: mongoose.Types.ObjectId;
  status: 'Pending' | 'Accepted' | 'In Progress' | 'Completed' | 'Cancelled' | 'Expired';
  date: Date;
  time: string;
  address: string;
  totalAmount: number;
  couponCode?: string;
  discountAmount?: number;
  coinsUsed?: number;
  finalAmount: number;
  rating?: number;
  review?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BookingSchema: Schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    workerId: { type: Schema.Types.ObjectId, ref: 'Worker' },
    subcategoryId: { type: Schema.Types.ObjectId, ref: 'Subcategory', required: true },
    status: { 
      type: String, 
      enum: ['Pending', 'Accepted', 'In Progress', 'Completed', 'Cancelled', 'Expired'],
      default: 'Pending'
    },
    date: { type: Date, required: true },
    time: { type: String, required: true },
    address: { type: String, required: true },
    totalAmount: { type: Number, required: true },
    couponCode: { type: String },
    discountAmount: { type: Number, default: 0 },
    coinsUsed: { type: Number, default: 0 },
    finalAmount: { type: Number, required: true },
    rating: { type: Number },
    review: { type: String }
  },
  { timestamps: true }
);

export default mongoose.model<IBooking>('Booking', BookingSchema);
