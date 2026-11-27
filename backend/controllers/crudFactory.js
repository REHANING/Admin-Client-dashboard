const { matchedData } = require('express-validator');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

/**
 * Generates admin CRUD handlers for a catalog model.
 *
 * @param {mongoose.Model} Model
 * @param {object}   opts
 * @param {string}   opts.label            Human name, e.g. "Hosting plan"
 * @param {object}   [opts.defaultSort]
 * @param {string[]} [opts.filterFields]   query params allowed as exact-match filters
 * @param {string[]} [opts.nestedMerge]    sub-objects merged key-by-key on update (e.g. "specs")
 * @param {Function} [opts.beforeDelete]   async (doc) => void, throw to block deletion
 * @param {Function} [opts.decorate]       async (plainDocs) => plainDocs, adds computed fields to list results
 * @param {string[]} [opts.nullableFields] optional fields that `null` in the body clears (e.g. originalPricePKR)
 */
const crudFactory = (
  Model,
  { label, defaultSort = { sortOrder: 1, createdAt: -1 }, filterFields = [], nestedMerge = [], beforeDelete, decorate, nullableFields = [] } = {}
) => {
  const findOr404 = async (id) => {
    const doc = await Model.findById(id);
    if (!doc) throw ApiError.notFound(`${label} not found`);
    return doc;
  };

  const list = asyncHandler(async (req, res) => {
    const filter = {};
    filterFields.forEach((f) => {
      const v = req.query[f];
      if (v === undefined || typeof v === 'object') return;
      filter[f] = v === 'true' ? true : v === 'false' ? false : v;
    });
    const docs = await Model.find(filter).sort(defaultSort);
    const data = decorate ? await decorate(docs.map((d) => d.toJSON())) : docs;
    return sendSuccess(res, { data, meta: { count: docs.length } });
  });

  const getOne = asyncHandler(async (req, res) => sendSuccess(res, { data: await findOr404(req.params.id) }));

  const create = asyncHandler(async (req, res) => {
    const doc = await Model.create(matchedData(req, { locations: ['body'] }));
    return sendSuccess(res, { statusCode: 201, message: `${label} created`, data: doc });
  });

  const update = asyncHandler(async (req, res) => {
    const doc = await findOr404(req.params.id);
    const data = matchedData(req, { locations: ['body'] });

    // Merge nested objects key-by-key so a partial update ({ specs: { freeSSL } })
    // doesn't wipe the sibling fields.
    nestedMerge.forEach((field) => {
      if (data[field] && typeof data[field] === 'object') {
        Object.entries(data[field]).forEach(([k, v]) => doc.set(`${field}.${k}`, v));
        delete data[field];
      }
    });
    doc.set(data);
    // Validators skip nulls (optional), so apply explicit "clear this field" requests here.
    nullableFields.forEach((field) => {
      if (req.body[field] === null) doc.set(field, undefined);
    });
    await doc.save();

    return sendSuccess(res, { message: `${label} updated`, data: doc });
  });

  const toggleActive = asyncHandler(async (req, res) => {
    const doc = await findOr404(req.params.id);
    doc.isActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : !doc.isActive;
    await doc.save();
    return sendSuccess(res, {
      message: `${label} ${doc.isActive ? 'activated' : 'deactivated'}`,
      data: doc,
    });
  });

  const remove = asyncHandler(async (req, res) => {
    const doc = await findOr404(req.params.id);
    if (beforeDelete) await beforeDelete(doc);
    await doc.deleteOne();
    return sendSuccess(res, { message: `${label} deleted`, data: { id: doc._id } });
  });

  return { list, getOne, create, update, toggleActive, remove };
};

module.exports = crudFactory;
