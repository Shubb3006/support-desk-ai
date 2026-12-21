import mongoose, { Schema, Document } from "mongoose";

export interface IWidget extends Document {
    tenantId: mongoose.Types.ObjectId;
    widgetId: string;
    name: string;
    isActive: boolean;
    welcomeMessage: string;
    primaryColor: string;
    createdAt: Date;
    updatedAt: Date;
}

const widgetSchema = new Schema<IWidget>(
    {
        tenantId: {
            type: Schema.Types.ObjectId,
            ref: "Tenant",
            required: true,
            index: true,
        },
        widgetId: {
            type: String,
            required: true,
            unique: true,
        },
        name: {
            type: String,
            required: true,
            trim: true,
        },
        isActive: {
            type: Boolean,
            required: true,
            default: true,
        },
        welcomeMessage: {
            type: String,
            trim: true,
            default: "Hi! How can I help you today?",
        },
        primaryColor: {
            type: String,
            default: "#2563eb",
        },
    },
    { timestamps: true }
);

const Widget =
    mongoose.models.Widget ||
    mongoose.model<IWidget>("Widget", widgetSchema);

export default Widget;