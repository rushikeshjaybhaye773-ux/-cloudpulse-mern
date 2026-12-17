const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      minlength: [2, 'Service name must be at least 2 characters'],
      maxlength: [100, 'Service name cannot exceed 100 characters'],
    },
    url: {
      type: String,
      required: [true, 'Service URL is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: ['UP', 'DOWN', 'DEGRADED', 'UNKNOWN'],
      default: 'UNKNOWN',
    },
    checkInterval: {
      type: Number,
      default: 1, // in minutes
      min: [1, 'Check interval must be at least 1 minute'],
      max: [1440, 'Check interval cannot exceed 1440 minutes'],
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    lastCheckedAt: {
      type: Date,
      default: null,
    },
    lastResponseTime: {
      type: Number,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

serviceSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Service', serviceSchema);
