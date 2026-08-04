import mongoose from 'mongoose';

const { Schema } = mongoose;

const ActionItemSchema = new Schema(
  {
    task: { type: String, required: true, trim: true },
    owner: { type: String, default: 'Unassigned', trim: true },
    dueDate: { type: String, default: '', trim: true },
    priority: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
    done: { type: Boolean, default: false },
  },
  { _id: false },
);

const SummarySchema = new Schema(
  {
    deviceId: { type: String, required: true, index: true },
    title: { type: String, trim: true, maxlength: 200, default: 'Untitled meeting' },
    sourceUrl: { type: String, default: '' },
    sourceType: {
      type: String,
      enum: ['selection', 'manual', 'file'],
      default: 'manual',
    },
    rawNotes: { type: String, required: true, minlength: 50, maxlength: 20000 },
    summary: { type: String, required: true },
    keyDecisions: { type: [String], default: [] },
    actionItems: { type: [ActionItemSchema], default: [] },
    meta: {
      model: String,
      latencyMs: Number,
      inputTokens: Number,
      outputTokens: Number,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

// History list: fetch a device's summaries newest-first.
SummarySchema.index({ deviceId: 1, createdAt: -1 });

// Full-text search across title/summary/rawNotes, weighted so title matches
// rank highest and raw notes (noisiest field) rank lowest.
SummarySchema.index(
  { title: 'text', summary: 'text', rawNotes: 'text' },
  { weights: { title: 5, summary: 3, rawNotes: 1 }, name: 'summary_text_search' },
);

SummarySchema.virtual('actionItemCount').get(function actionItemCount() {
  return this.actionItems?.length ?? 0;
});

export const Summary = mongoose.model('Summary', SummarySchema);
