import mongoose, { Schema, Document, Mongoose } from "mongoose";


export interface Itenant extends Document {
    name: String,
    slug: String,
    status: 'active' | 'inactive',
    createdAt: Date,
    updatedAt: Date
}

const tenantSchema = new Schema<Itenant>(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        slug: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        status: {
            type: String,
            enum: ["active", "inactive"],
            default: "active",
        },
    }, { timestamps: true }
)

const Tenant = mongoose.models.Tenant || mongoose.model<Itenant>("Tenant", tenantSchema)

export default Tenant;

