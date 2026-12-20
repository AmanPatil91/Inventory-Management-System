import { ApiError } from '../../shared/utils/ApiError.js';
import { Category, toSlug } from './category.model.js';
import { Product } from '../products/product.model.js';

function sanitizeCategory(category, productCount = undefined) {
  const plain = typeof category.toJSON === 'function' ? category.toJSON() : { ...category };
  if (plain._id) {
    plain.id = plain._id.toString();
    delete plain._id;
  }
  delete plain.__v;
  if (productCount !== undefined) {
    plain.productCount = productCount;
  }
  return plain;
}

export async function createCategory({ name, description = '', isActive = true }) {
  const slug = toSlug(name);
  const existing = await Category.findOne({ slug });
  if (existing) {
    throw ApiError.conflict(`Category "${name}" already exists`);
  }

  const category = await Category.create({ name, slug, description, isActive });
  return sanitizeCategory(category, 0);
}

export async function listCategories({ page = 1, limit = 50, search = '', isActive } = {}) {
  const filter = {};
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { description: { $regex: escaped, $options: 'i' } },
    ];
  }
  if (typeof isActive === 'boolean') {
    filter.isActive = isActive;
  }

  const skip = (page - 1) * limit;
  const [categories, total] = await Promise.all([
    Category.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    Category.countDocuments(filter),
  ]);

  const counts = await Promise.all(
    categories.map((cat) => Product.countDocuments({ category: cat._id }))
  );

  return {
    categories: categories.map((cat, idx) => sanitizeCategory(cat, counts[idx])),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getCategoryById(id) {
  const category = await Category.findById(id);
  if (!category) {
    throw ApiError.notFound('Category not found');
  }
  const productCount = await Product.countDocuments({ category: category._id });
  return sanitizeCategory(category, productCount);
}

export async function updateCategory(id, updates) {
  const category = await Category.findById(id);
  if (!category) {
    throw ApiError.notFound('Category not found');
  }

  if (updates.name !== undefined) {
    const nextSlug = toSlug(updates.name);
    if (nextSlug !== category.slug) {
      const duplicate = await Category.findOne({ slug: nextSlug, _id: { $ne: category._id } });
      if (duplicate) {
        throw ApiError.conflict(`Category "${updates.name}" already exists`);
      }
      category.slug = nextSlug;
    }
    category.name = updates.name;
  }
  if (updates.description !== undefined) {
    category.description = updates.description;
  }
  if (updates.isActive !== undefined) {
    category.isActive = updates.isActive;
  }

  await category.save();
  const productCount = await Product.countDocuments({ category: category._id });
  return sanitizeCategory(category, productCount);
}

export async function deleteCategory(id) {
  const category = await Category.findById(id);
  if (!category) {
    throw ApiError.notFound('Category not found');
  }

  const linkedProducts = await Product.countDocuments({ category: category._id });
  if (linkedProducts > 0) {
    throw ApiError.conflict(
      `Cannot delete category "${category.name}" because ${linkedProducts} product(s) are assigned to it. Reassign or remove those products first.`
    );
  }

  await Category.deleteOne({ _id: category._id });
  return sanitizeCategory(category, 0);
}
