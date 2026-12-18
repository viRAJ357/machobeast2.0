import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { allProducts as initialProducts, brands as initialBrands, categories as initialCategories } from '../../data/products';
import API from '../../services/api';

const STORAGE_KEY = 'machobeast_custom_products';
const BRANDS_STORAGE_KEY = 'machobeast_custom_brands';
const CATEGORIES_STORAGE_KEY = 'machobeast_custom_categories';

// Deduplicate product arrays by stable identifier so React lists never receive duplicate keys
const dedupeProducts = (list = []) => {
  const seen = new Set();
  const result = [];
  for (const item of list) {
    if (!item) continue;
    const key = item.id || item._id;
    if (!key) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ ...item, id: item.id || item._id });
  }
  return result;
};

// Load stored items from localStorage
const loadStoredProducts = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return dedupeProducts([...parsed, ...initialProducts]);
      }
    }
  } catch (err) {
    console.error('Failed to parse stored products:', err);
  }
  return dedupeProducts(initialProducts);
};

const loadStoredBrands = () => {
  try {
    const saved = localStorage.getItem(BRANDS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.error('Failed to parse stored brands:', err);
  }
  return initialBrands;
};

const loadStoredCategories = () => {
  try {
    const saved = localStorage.getItem(CATEGORIES_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.error('Failed to parse stored categories:', err);
  }
  return initialCategories;
};

// Async thunk to fetch products from backend API
export const fetchProductsThunk = createAsyncThunk(
  'products/fetchProducts',
  async (_, { rejectWithValue }) => {
    try {
      const response = await API.get('/products');
      const rawList = Array.isArray(response)
        ? response
        : Array.isArray(response?.data)
        ? response.data
        : [];
      return dedupeProducts(rawList);
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Async thunk to fetch distinct categories from backend API
export const fetchCategoriesThunk = createAsyncThunk(
  'products/fetchCategories',
  async (_, { rejectWithValue }) => {
    try {
      const response = await API.get('/products/categories');
      const cats =
        response?.data?.categories ||
        response?.categories ||
        (Array.isArray(response?.data) ? response.data : []) ||
        (Array.isArray(response) ? response : []);
      return Array.isArray(cats) ? cats : [];
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// Async thunk to save product to backend API
export const syncProductToBackendThunk = createAsyncThunk(
  'products/syncProduct',
  async (product, { rejectWithValue }) => {
    try {
      const response = await API.post('/products', product);
      return response.data;
    } catch (err) {
      // Backend may be offline, we still succeed locally
      return rejectWithValue(err.message);
    }
  }
);

// Async thunk for bulk actions
export const bulkProductActionThunk = createAsyncThunk(
  'products/bulkAction',
  async ({ action, productIds, discountPercent, isActive }, { dispatch, rejectWithValue }) => {
    try {
      const response = await API.post('/products/bulk-action', {
        action,
        productIds,
        discountPercent,
        isActive
      });
      dispatch(bulkAction({ action, productIds, discountPercent, isActive }));
      return response?.data || response;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

const initialState = {
  items: loadStoredProducts(),
  brands: loadStoredBrands(),
  categories: loadStoredCategories(),
  loading: false,
  error: null,
  isDraggingProduct: null, // Tracks product currently dragged for MachoBeast drag & drop
};

const saveProductsToStorage = (products) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
  } catch (err) {
    console.error('Could not save products to localStorage:', err);
  }
};

const productSlice = createSlice({
  name: 'products',
  initialState,
  reducers: {
    // Admin Add Product
    addProduct: (state, action) => {
      const newId = action.payload.id || `custom-${Date.now()}`;
      const newProduct = {
        ...action.payload,
        id: newId,
        rating: action.payload.rating || 5.0,
        numReviews: action.payload.numReviews || 1,
        createdAt: new Date().toISOString()
      };
      // Replace existing if same id, otherwise prepend
      state.items = dedupeProducts([newProduct, ...state.items]);
      saveProductsToStorage(state.items);
    },

    // Admin Update Product
    updateProduct: (state, action) => {
      const updated = action.payload;
      const index = state.items.findIndex((p) => p.id === updated.id);
      if (index !== -1) {
        state.items[index] = { ...state.items[index], ...updated };
        saveProductsToStorage(state.items);
      }
    },

    // Admin Delete Product
    deleteProduct: (state, action) => {
      const id = action.payload;
      state.items = state.items.filter((p) => p.id !== id);
      saveProductsToStorage(state.items);
    },

    // Admin Reset to Factory Catalog
    resetToDefaultCatalog: (state) => {
      state.items = [...initialProducts];
      localStorage.removeItem(STORAGE_KEY);
    },

    // Add new Category dynamically
    addCategory: (state, action) => {
      const newCat = action.payload;
      if (!state.categories.find((c) => c.id === newCat.id)) {
        state.categories.push(newCat);
        localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(state.categories));
      }
    },

    // Add new Brand dynamically
    addBrand: (state, action) => {
      const newBrand = action.payload;
      if (!state.brands.find((b) => b.id === newBrand.id)) {
        state.brands.push(newBrand);
        localStorage.setItem(BRANDS_STORAGE_KEY, JSON.stringify(state.brands));
      }
    },

    // Drag and Drop state tracking for global drop indicators
    setDraggingProduct: (state, action) => {
      state.isDraggingProduct = action.payload;
    },
    clearDraggingProduct: (state) => {
      state.isDraggingProduct = null;
    },

    // Pillar 4: Instant Toggles & Inline Edits
    toggleBestseller: (state, action) => {
      const id = action.payload;
      const item = state.items.find((p) => p.id === id || p._id === id);
      if (item) {
        item.isBestseller = !item.isBestseller;
        saveProductsToStorage(state.items);
      }
    },
    toggleActive: (state, action) => {
      const id = action.payload;
      const item = state.items.find((p) => p.id === id || p._id === id);
      if (item) {
        item.isActive = item.isActive === false ? true : false;
        saveProductsToStorage(state.items);
      }
    },
    inlineUpdateProduct: (state, action) => {
      const { id, field, value } = action.payload;
      const item = state.items.find((p) => p.id === id || p._id === id);
      if (item) {
        item[field] = value;
        if (field === 'price' || field === 'mrp') {
          if (item.variants && item.variants.length > 0) {
            item.variants[0][field] = value;
          }
        }
        saveProductsToStorage(state.items);
      }
    },
    bulkAction: (state, action) => {
      const { action: act, productIds = [], discountPercent, isActive } = action.payload;
      const idSet = new Set(productIds);
      if (act === 'delete') {
        state.items = state.items.filter((p) => !idSet.has(p.id) && !idSet.has(p._id));
      } else if (act === 'mark_oos') {
        state.items.forEach((p) => {
          if (idSet.has(p.id) || idSet.has(p._id)) {
            p.stockQuantity = 0;
            p.inStock = false;
          }
        });
      } else if (act === 'toggle_active') {
        state.items.forEach((p) => {
          if (idSet.has(p.id) || idSet.has(p._id)) {
            p.isActive = !!isActive;
          }
        });
      } else if (act === 'apply_discount') {
        const factor = (100 - (Number(discountPercent) || 10)) / 100;
        state.items.forEach((p) => {
          if (idSet.has(p.id) || idSet.has(p._id)) {
            const base = p.mrp || p.price;
            p.price = Math.round(base * factor);
            if (p.variants && p.variants.length > 0) {
              p.variants[0].price = Math.round(base * factor);
            }
          }
        });
      }
      saveProductsToStorage(state.items);
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProductsThunk.fulfilled, (state, action) => {
        if (Array.isArray(action.payload)) {
          const formatted = dedupeProducts(action.payload);
          const remoteIds = new Set(formatted.map((p) => p.id));
          const localOnly = state.items.filter((p) => !remoteIds.has(p.id));
          state.items = formatted;

          // Dynamically detect any new categories from loaded backend products
          let addedNewCategory = false;
          formatted.forEach((p) => {
            if (p.category) {
              const catSlug = p.category.toLowerCase().trim();
              const exists = state.categories.some(
                (c) => c.id.toLowerCase() === catSlug || c.name.toLowerCase() === catSlug
              );
              if (!exists) {
                const displayName = catSlug
                  .replace(/[-_]/g, ' ')
                  .replace(/\b\w/g, (l) => l.toUpperCase());
                state.categories.push({
                  id: catSlug,
                  name: displayName,
                  icon: '⚡'
                });
                addedNewCategory = true;
              }
            }
          });
          if (addedNewCategory) {
            localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(state.categories));
          }

          saveProductsToStorage(state.items);
        }
      })
      .addCase(fetchCategoriesThunk.fulfilled, (state, action) => {
        if (action.payload && action.payload.length > 0) {
          let updated = false;
          action.payload.forEach((catItem) => {
            const catId = typeof catItem === 'string' ? catItem : catItem?.id || catItem?._id;
            if (!catId) return;
            const slug = catId.toLowerCase().trim();
            const exists = state.categories.some(
              (c) => c.id.toLowerCase() === slug || c.name.toLowerCase() === slug
            );
            if (!exists) {
              const displayName =
                typeof catItem === 'object' && catItem.name
                  ? catItem.name
                  : catId
                      .replace(/[-_]/g, ' ')
                      .replace(/\b\w/g, (l) => l.toUpperCase());
              state.categories.push({
                id: slug,
                name: displayName,
                icon: typeof catItem === 'object' && catItem.icon ? catItem.icon : '⚡'
              });
              updated = true;
            }
          });
          if (updated) {
            localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(state.categories));
          }
        }
      });
  }
});

export const {
  addProduct,
  updateProduct,
  deleteProduct,
  resetToDefaultCatalog,
  addCategory,
  addBrand,
  setDraggingProduct,
  clearDraggingProduct,
  toggleBestseller,
  toggleActive,
  inlineUpdateProduct,
  bulkAction
} = productSlice.actions;

export default productSlice.reducer;
