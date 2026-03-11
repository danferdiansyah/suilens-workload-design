<script setup lang="ts">
import { ref, onMounted, watch } from "vue";

interface Lens {
  id: string;
  modelName: string;
  manufacturerName: string;
  minFocalLength: number;
  maxFocalLength: number;
  maxAperture: string;
  mountType: string;
  dayPrice: string;
  weekendPrice: string;
  description: string | null;
}

interface InventoryItem {
  id: string;
  lensId: string;
  branchCode: string;
  totalQuantity: number;
  availableQuantity: number;
}

interface Order {
  id: string;
  customerName: string;
  customerEmail: string;
  lensId: string;
  lensSnapshot: { modelName: string; manufacturerName: string; dayPrice: string } | null;
  branchCode?: string;
  startDate: string;
  endDate: string;
  totalPrice: string;
  status: string;
  createdAt: string;
}

const lenses = ref<Lens[]>([]);
const orders = ref<Order[]>([]);
const lensStock = ref<Record<string, InventoryItem[]>>({});
const selectedLensStock = ref<InventoryItem[]>([]);
const errorMsg = ref("");
const successMsg = ref("");
const activeTab = ref<"catalog" | "order" | "orders">("catalog");
const loadingStock = ref<Record<string, boolean>>({});
const submitting = ref(false);
const cancellingOrderId = ref<string | null>(null);

const form = ref({
  customerName: "",
  customerEmail: "",
  lensId: "",
  branchCode: "",
  startDate: "",
  endDate: "",
});

const branches = ["KB-JKT-S", "KB-JKT-E", "KB-JKT-N"];

async function fetchLenses() {
  const res = await fetch("/api/lenses");
  lenses.value = await res.json();
  // Fetch stock for all lenses
  for (const lens of lenses.value) {
    fetchStockForLens(lens.id);
  }
}

async function fetchStockForLens(lensId: string) {
  loadingStock.value[lensId] = true;
  try {
    const res = await fetch(`/api/inventory/lenses/${lensId}`);
    const data = await res.json();
    lensStock.value[lensId] = data;
  } catch {
    lensStock.value[lensId] = [];
  }
  loadingStock.value[lensId] = false;
}

async function fetchOrders() {
  const res = await fetch("/api/orders");
  orders.value = await res.json();
}

async function submitOrder() {
  errorMsg.value = "";
  successMsg.value = "";
  submitting.value = true;
  try {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form.value),
    });
    const data = await res.json();
    if (!res.ok) {
      errorMsg.value = data.error || "Gagal membuat pesanan";
      return;
    }
    successMsg.value = `Pesanan berhasil dibuat! ID: ${data.id}`;
    form.value = { customerName: "", customerEmail: "", lensId: "", branchCode: "", startDate: "", endDate: "" };
    selectedLensStock.value = [];
    fetchOrders();
    // Refresh stock data for all lenses
    for (const lens of lenses.value) {
      fetchStockForLens(lens.id);
    }
  } catch (err: any) {
    errorMsg.value = err.message;
  } finally {
    submitting.value = false;
  }
}

async function cancelOrder(orderId: string) {
  errorMsg.value = "";
  successMsg.value = "";
  cancellingOrderId.value = orderId;
  try {
    const res = await fetch(`/api/orders/${orderId}/cancel`, { method: "PATCH" });
    const data = await res.json();
    if (!res.ok) {
      errorMsg.value = data.error || "Gagal membatalkan pesanan";
      return;
    }
    successMsg.value = `Pesanan ${orderId} berhasil dibatalkan`;
    fetchOrders();
    // Refresh stock data (stock will be released asynchronously)
    setTimeout(() => {
      for (const lens of lenses.value) {
        fetchStockForLens(lens.id);
      }
    }, 1500);
  } catch (err: any) {
    errorMsg.value = err.message;
  } finally {
    cancellingOrderId.value = null;
  }
}

function formatPrice(price: string) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(Number(price));
}

function getStockForBranch(lensId: string, branchCode: string): number | null {
  const items = lensStock.value[lensId];
  if (!items) return null;
  const item = items.find((i) => i.branchCode === branchCode);
  return item ? item.availableQuantity : 0;
}

function getBranchLabel(code: string): string {
  const labels: Record<string, string> = {
    "KB-JKT-S": "Jakarta Selatan",
    "KB-JKT-E": "Jakarta Timur",
    "KB-JKT-N": "Jakarta Utara",
  };
  return labels[code] || code;
}

// Watch lens selection in order form to load stock info
watch(() => form.value.lensId, async (newLensId) => {
  if (newLensId) {
    try {
      const res = await fetch(`/api/inventory/lenses/${newLensId}`);
      selectedLensStock.value = await res.json();
    } catch {
      selectedLensStock.value = [];
    }
  } else {
    selectedLensStock.value = [];
  }
});

onMounted(() => {
  fetchLenses();
  fetchOrders();
});
</script>

<template>
  <div class="app">
    <header>
      <h1>🔍 SuiLens</h1>
      <p>Rental Lensa Kamera Premium</p>
    </header>

    <nav>
      <button :class="{ active: activeTab === 'catalog' }" @click="activeTab = 'catalog'">Katalog</button>
      <button :class="{ active: activeTab === 'order' }" @click="activeTab = 'order'">Pesan</button>
      <button :class="{ active: activeTab === 'orders' }" @click="activeTab = 'orders'; fetchOrders()">Riwayat</button>
    </nav>

    <div v-if="errorMsg" class="alert error">⚠️ {{ errorMsg }}</div>
    <div v-if="successMsg" class="alert success">✅ {{ successMsg }}</div>

    <!-- Catalog Tab -->
    <section v-if="activeTab === 'catalog'">
      <h2>Katalog Lensa</h2>
      <div class="grid">
        <div v-for="lens in lenses" :key="lens.id" class="card">
          <h3>{{ lens.manufacturerName }} {{ lens.modelName }}</h3>
          <p><strong>Mount:</strong> {{ lens.mountType }}</p>
          <p><strong>Focal:</strong> {{ lens.minFocalLength }}-{{ lens.maxFocalLength }}mm</p>
          <p><strong>Aperture:</strong> f/{{ lens.maxAperture }}</p>
          <p><strong>Harga/hari:</strong> {{ formatPrice(lens.dayPrice) }}</p>
          <p class="desc">{{ lens.description }}</p>

          <!-- Stock availability per branch -->
          <div class="stock-info">
            <strong>Ketersediaan Stok:</strong>
            <div v-if="loadingStock[lens.id]" class="stock-loading">Memuat stok...</div>
            <div v-else class="stock-grid">
              <div v-for="branch in branches" :key="branch" class="stock-item">
                <span class="branch-name">{{ getBranchLabel(branch) }}</span>
                <span
                  class="stock-badge"
                  :class="{
                    'stock-available': (getStockForBranch(lens.id, branch) ?? 0) > 0,
                    'stock-empty': (getStockForBranch(lens.id, branch) ?? 0) === 0
                  }"
                >
                  {{ getStockForBranch(lens.id, branch) ?? '-' }} unit
                </span>
              </div>
            </div>
          </div>

          <button @click="form.lensId = lens.id; activeTab = 'order'">Pesan Lensa Ini</button>
        </div>
      </div>
    </section>

    <!-- Order Form Tab -->
    <section v-if="activeTab === 'order'">
      <h2>Form Pemesanan</h2>
      <form @submit.prevent="submitOrder" class="form">
        <label>
          Nama
          <input v-model="form.customerName" required placeholder="Nama lengkap" />
        </label>
        <label>
          Email
          <input v-model="form.customerEmail" type="email" required placeholder="email@contoh.com" />
        </label>
        <label>
          Lensa
          <select v-model="form.lensId" required>
            <option value="" disabled>Pilih lensa</option>
            <option v-for="lens in lenses" :key="lens.id" :value="lens.id">
              {{ lens.manufacturerName }} {{ lens.modelName }} - {{ formatPrice(lens.dayPrice) }}/hari
            </option>
          </select>
        </label>

        <!-- Stock availability for selected lens -->
        <div v-if="selectedLensStock.length > 0" class="selected-stock-info">
          <strong>Stok tersedia untuk lensa yang dipilih:</strong>
          <div class="stock-grid">
            <div v-for="item in selectedLensStock" :key="item.id" class="stock-item">
              <span class="branch-name">{{ getBranchLabel(item.branchCode) }}</span>
              <span
                class="stock-badge"
                :class="{
                  'stock-available': item.availableQuantity > 0,
                  'stock-empty': item.availableQuantity === 0
                }"
              >
                {{ item.availableQuantity }} / {{ item.totalQuantity }} unit
              </span>
            </div>
          </div>
        </div>

        <label>
          Cabang
          <select v-model="form.branchCode" required>
            <option value="" disabled>Pilih cabang</option>
            <option v-for="branch in branches" :key="branch" :value="branch">
              {{ getBranchLabel(branch) }} ({{ branch }})
              <template v-if="form.lensId">
                — Stok: {{ getStockForBranch(form.lensId, branch) ?? '?' }}
              </template>
            </option>
          </select>
        </label>
        <label>
          Tanggal Mulai
          <input v-model="form.startDate" type="date" required />
        </label>
        <label>
          Tanggal Selesai
          <input v-model="form.endDate" type="date" required />
        </label>
        <button type="submit" :disabled="submitting">{{ submitting ? 'Memproses...' : 'Buat Pesanan' }}</button>
      </form>
    </section>

    <!-- Orders Tab -->
    <section v-if="activeTab === 'orders'">
      <h2>Riwayat Pesanan</h2>
      <div v-if="orders.length === 0" class="empty">Belum ada pesanan.</div>
      <table v-else>
        <thead>
          <tr>
            <th>ID</th>
            <th>Pelanggan</th>
            <th>Lensa</th>
            <th>Cabang</th>
            <th>Periode</th>
            <th>Total</th>
            <th>Status</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="order in orders" :key="order.id">
            <td>{{ order.id.slice(0, 8) }}...</td>
            <td>{{ order.customerName }}</td>
            <td>{{ (order.lensSnapshot as any)?.modelName || '-' }}</td>
            <td>{{ order.branchCode || '-' }}</td>
            <td>{{ new Date(order.startDate).toLocaleDateString('id-ID') }} - {{ new Date(order.endDate).toLocaleDateString('id-ID') }}</td>
            <td>{{ formatPrice(order.totalPrice) }}</td>
            <td><span :class="'status-' + order.status">{{ order.status }}</span></td>
            <td>
              <button v-if="order.status === 'pending' || order.status === 'confirmed'" @click="cancelOrder(order.id)" class="btn-cancel" :disabled="cancellingOrderId === order.id">{{ cancellingOrderId === order.id ? 'Membatalkan...' : 'Batalkan' }}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: system-ui, -apple-system, sans-serif; background: #f5f5f5; color: #333; }
.app { max-width: 1100px; margin: 0 auto; padding: 20px; }
header { text-align: center; padding: 20px 0; }
header h1 { font-size: 2rem; color: #1a1a2e; }
header p { color: #666; }
nav { display: flex; gap: 8px; margin-bottom: 20px; justify-content: center; }
nav button { padding: 10px 24px; border: 2px solid #1a1a2e; background: white; cursor: pointer; border-radius: 6px; font-weight: 600; transition: all 0.2s; }
nav button.active { background: #1a1a2e; color: white; }
.alert { padding: 12px 16px; border-radius: 6px; margin-bottom: 16px; }
.alert.error { background: #fee; color: #c00; border: 1px solid #fcc; }
.alert.success { background: #efe; color: #060; border: 1px solid #cfc; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
.card { background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
.card h3 { margin-bottom: 8px; color: #1a1a2e; }
.card p { margin: 4px 0; font-size: 0.9rem; }
.card .desc { color: #888; font-size: 0.85rem; margin-top: 8px; }
.card button { margin-top: 12px; padding: 8px 16px; background: #1a1a2e; color: white; border: none; border-radius: 4px; cursor: pointer; }

/* Stock info styles */
.stock-info { margin-top: 12px; padding-top: 10px; border-top: 1px solid #eee; }
.stock-info strong { font-size: 0.85rem; display: block; margin-bottom: 6px; }
.stock-loading { font-size: 0.8rem; color: #999; }
.stock-grid { display: flex; flex-direction: column; gap: 4px; }
.stock-item { display: flex; justify-content: space-between; align-items: center; font-size: 0.82rem; }
.branch-name { color: #555; }
.stock-badge { padding: 2px 8px; border-radius: 10px; font-size: 0.75rem; font-weight: 600; }
.stock-available { background: #e6f7e6; color: #1a8a1a; }
.stock-empty { background: #fee; color: #c00; }

.selected-stock-info { background: #f8f9ff; padding: 12px; border-radius: 8px; border: 1px solid #e0e4ff; }
.selected-stock-info strong { font-size: 0.85rem; display: block; margin-bottom: 8px; }

.form { max-width: 500px; display: flex; flex-direction: column; gap: 14px; }
.form label { display: flex; flex-direction: column; gap: 4px; font-weight: 600; font-size: 0.9rem; }
.form input, .form select { padding: 10px; border: 1px solid #ddd; border-radius: 6px; font-size: 1rem; }
.form button { padding: 12px; background: #1a1a2e; color: white; border: none; border-radius: 6px; font-size: 1rem; cursor: pointer; font-weight: 600; }
table { width: 100%; border-collapse: collapse; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
th, td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; font-size: 0.85rem; }
th { background: #1a1a2e; color: white; }
.status-pending { color: #f90; font-weight: 600; }
.status-confirmed { color: #09f; font-weight: 600; }
.status-active { color: #0c0; font-weight: 600; }
.status-returned { color: #666; font-weight: 600; }
.status-cancelled { color: #c00; font-weight: 600; }
.btn-cancel { padding: 4px 12px; background: #c00; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 0.8rem; }
.empty { text-align: center; color: #999; padding: 40px; }
</style>
