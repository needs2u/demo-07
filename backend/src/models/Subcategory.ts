import mongoose, { Schema, Document } from 'mongoose';

export interface ISubcategory extends Document {
  categoryId: mongoose.Types.ObjectId;
  name: string;
  description: string;
  price: number;
  icon: string;
  estimatedTime: string;
}

const SubcategorySchema: Schema = new Schema(
  {
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    name: { type: String, required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true },
    icon: { type: String, required: true },
    estimatedTime: { type: String, required: true }
  },
  { timestamps: true }
);

export default mongoose.model<ISubcategory>('Subcategory', SubcategorySchema);
