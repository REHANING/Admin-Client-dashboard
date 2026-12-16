const mongoose = require('mongoose');
const { TICKET_STATUS, TICKET_PRIORITY, TICKET_DEPARTMENTS } = require('../config/constants');

/**
 * Support ticket for the client overview. The demo has no real helpdesk:
 * seeded tickets are written for the demo and carry isDemo: true.
 * status: open = waiting for support, answered = support replied (client's turn), closed.
 */
const ticketSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription' },
    number: { type: String, required: true, trim: true, unique: true },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    department: { type: String, enum: TICKET_DEPARTMENTS, default: 'technical' },
    priority: { type: String, enum: TICKET_PRIORITY, default: 'normal' },
    status: { type: String, enum: TICKET_STATUS, default: 'open', index: true },
    lastReplyBy: { type: String, enum: ['client', 'staff'], default: 'client' },
    lastReplyAt: { type: Date, default: Date.now },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

module.exports = mongoose.model('Ticket', ticketSchema);
