import mongoose, { Schema, Document } from "mongoose";

export interface IUser extends Document {
    tenantId: mongoose.Types.ObjectId
    name: String,
    email: String,
    password: String,
    role: String,
    createdAt: Date,
    updatedAt: Date,
}


const userSchema = new Schema<IUser>(
    {
        tenantId: {
            type: mongoose.Types.ObjectId,
            ref: "Tenant",
            required: true
        },
        name: {
            type: String,
            required: true,
            trim: true,

        },
        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            required: true,
            select: false,
        },
        role: {
            type: String,
            enum: ["admin", "agent", "super_admin"],
            default: "admin",
        },
    }, { timestamps: true }
)

userSchema.index(
    { tenantId: 1, email: 1 },
    { unique: true }
);


const User =
    mongoose.models.User ||
    mongoose.model<IUser>("User", userSchema);

export default User;