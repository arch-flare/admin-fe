"use client";

import React, { useEffect, useRef, useState } from 'react';
import api, { get } from "@/utils/api";
import { isAxiosError } from "axios";
import { Eye, Pencil, Trash2, Plus, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast, ToastContainer } from "react-toastify";

interface Product {
    id: number;
    name: string;
    description: string;
    price: number;
    stock_quantity: number;
    sku: string;
    is_active: boolean;
    image_urls: string[];
    images: string[];
    category: {
        id: number;
        name: string;
    };
    created_at: string;
}

type ProductStatusFilter = "all" | "active" | "inactive";
type DeleteResponse = { status: boolean; message?: string };

const ProductsTable = () => {
    const router = useRouter();
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [page, setPage] = useState(1);
    const [lastPage, setLastPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState<ProductStatusFilter>("all");
    const [reload, setReload] = useState(0);
    const [productToDelete, setProductToDelete] = useState<Product | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const deleteDialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const timeout = window.setTimeout(() => {
            setSearch(searchInput.trim());
            setPage(1);
        }, 300);

        return () => window.clearTimeout(timeout);
    }, [searchInput]);

    useEffect(() => {
        let cancelled = false;

        const fetchProducts = async () => {
            try {
                setLoading(true);
                setError(null);
                const response: any = await get("/admin/products", { page, search, status });
                if (cancelled) return;

                if (response.status) {
                    if (page > response.products.last_page) {
                        setPage(response.products.last_page);
                    }
                    setProducts(response.products.data);
                    setLastPage(response.products.last_page);
                    setTotal(response.products.total);
                }
            } catch (err) {
                if (!cancelled) setError('Failed to fetch products');
                console.error('Error fetching products:', err);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        fetchProducts();
        return () => {
            cancelled = true;
        };
    }, [page, search, status, reload]);

    useEffect(() => {
        if (productToDelete) deleteDialog.current?.showModal();
    }, [productToDelete]);

    const openDeleteDialog = (product: Product) => {
        setProductToDelete(product);
        setDeleteError(null);
    };

    const handleDelete = async () => {
        if (!productToDelete || deleting) return;

        const fallback = "Could not delete this product. Please try again.";
        setDeleting(true);
        setDeleteError(null);
        try {
            const response = await api.delete<DeleteResponse, DeleteResponse>(`/products/${productToDelete.id}`);
            if (!response.status) {
                setDeleteError(response.message || fallback);
                return;
            }

            deleteDialog.current?.close();
            toast.success(`“${productToDelete.name}” was deleted.`);
            setReload((current) => current + 1);
        } catch (err) {
            const response = isAxiosError<DeleteResponse>(err) ? err.response : undefined;
            if (response?.status === 404) {
                setDeleteError("This product no longer exists.");
                setReload((current) => current + 1);
            } else {
                const message = response?.data?.message;
                setDeleteError(typeof message === "string" && message.trim() ? message : fallback);
            }
        } finally {
            setDeleting(false);
        }
    };

    return (
        <div className="rounded-sm border border-stroke bg-white px-5 pb-2.5 pt-6 shadow-default dark:border-strokedark dark:bg-boxdark sm:px-7.5 xl:pb-1">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <h4 className="text-xl font-semibold text-black dark:text-white">
                    Products
                </h4>
                <button
                    onClick={() => router.push('/shop/products/add')}
                    className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-white hover:bg-opacity-90"
                >
                    <Plus size={16} />
                    Add Product
                </button>
            </div>

            <div className="mb-5 flex flex-col gap-3 sm:flex-row">
                <label className="relative block flex-1 sm:max-w-md">
                    <span className="sr-only">Search products</span>
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-bodydark2" />
                    <input
                        type="search"
                        value={searchInput}
                        onChange={(event) => setSearchInput(event.target.value)}
                        placeholder="Search by name, SKU, or category"
                        className="w-full rounded border border-stroke bg-transparent py-2.5 pl-10 pr-4 text-sm text-black outline-none focus:border-primary dark:border-strokedark dark:text-white"
                    />
                </label>

                <label className="flex items-center gap-2 text-sm text-black dark:text-white">
                    <span>Status</span>
                    <select
                        value={status}
                        onChange={(event) => {
                            setStatus(event.target.value as ProductStatusFilter);
                            setPage(1);
                        }}
                        className="min-w-[150px] rounded border border-stroke bg-transparent px-3 py-2.5 text-sm text-black outline-none focus:border-primary dark:border-strokedark dark:text-white dark:bg-boxdark"
                        aria-label="Filter products by status"
                    >
                        <option value="all">All statuses</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                    </select>
                </label>
            </div>

            <div className="max-w-full overflow-x-auto">
                <table className="w-full table-auto">
                    <thead>
                        <tr className="bg-gray-2 text-left dark:bg-meta-4">
                            <th className="min-w-[220px] px-4 py-4 font-medium text-black dark:text-white xl:pl-11">
                                Product Details
                            </th>
                            <th className="min-w-[150px] px-4 py-4 font-medium text-black dark:text-white">
                                Category
                            </th>
                            <th className="min-w-[120px] px-4 py-4 font-medium text-black dark:text-white">
                                Price
                            </th>
                            <th className="min-w-[120px] px-4 py-4 font-medium text-black dark:text-white">
                                Stock
                            </th>
                            <th className="min-w-[120px] px-4 py-4 font-medium text-black dark:text-white">
                                Status
                            </th>
                            <th className="px-4 py-4 font-medium text-black dark:text-white">
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {error ? (
                            <tr>
                                <td colSpan={6} className="border-b border-[#eee] px-4 py-8 text-center text-danger dark:border-strokedark">
                                    {error}
                                </td>
                            </tr>
                        ) : loading ? (
                            <tr>
                                <td colSpan={6} className="border-b border-[#eee] px-4 py-8 text-center text-bodydark2 dark:border-strokedark">
                                    Loading products...
                                </td>
                            </tr>
                        ) : products.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="border-b border-[#eee] px-4 py-8 text-center text-bodydark2 dark:border-strokedark">
                                    No products match your search and filters.
                                </td>
                            </tr>
                        ) : products.map((product) => (
                            <tr key={product.id}>
                                <td className="border-b border-[#eee] px-4 py-5 pl-9 dark:border-strokedark xl:pl-11">
                                    <div className="flex items-center gap-3">
                                        <div className="h-12 w-12 overflow-hidden rounded-lg">
                                            <img
                                                src={product.image_urls[0] || '/api/placeholder/48/48'}
                                                alt={product.name}
                                                className="h-full w-full object-cover"
                                            />
                                        </div>
                                        <div>
                                            <h5 className="font-medium text-black dark:text-white">
                                                {product.name}
                                            </h5>
                                            <p className="text-sm text-meta-3">SKU: {product.sku}</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="border-b border-[#eee] px-4 py-5 dark:border-strokedark">
                                    <p className="text-black dark:text-white">
                                        {product.category.name}
                                    </p>
                                </td>
                                <td className="border-b border-[#eee] px-4 py-5 dark:border-strokedark">
                                    <p className="text-meta-3">
                                        KES{product.price}
                                    </p>
                                </td>
                                <td className="border-b border-[#eee] px-4 py-5 dark:border-strokedark">
                                    <p className="text-black dark:text-white">
                                        {product.stock_quantity}
                                    </p>
                                </td>
                                <td className="border-b border-[#eee] px-4 py-5 dark:border-strokedark">
                                    <p
                                        className={`inline-flex rounded-full bg-opacity-10 px-3 py-1 text-sm font-medium ${product.is_active
                                            ? "bg-success text-success"
                                            : "bg-danger text-danger"
                                            }`}
                                    >
                                        {product.is_active ? 'Active' : 'Inactive'}
                                    </p>
                                </td>
                                <td className="border-b border-[#eee] px-4 py-5 dark:border-strokedark">
                                    <div className="flex items-center space-x-3.5">
                                        <button
                                            className="hover:text-primary"
                                            onClick={() => router.push(`/shop/products/show/${product.id}`)}
                                            title="View Product"
                                        >
                                            <Eye className="h-5 w-5" />
                                        </button>
                                        <button
                                            className="hover:text-primary"
                                            onClick={() => router.push(`/shop/products/edit/${product.id}`)}
                                            title="Edit Product"
                                        >
                                            <Pencil className="h-5 w-5" />
                                        </button>
                                        <button
                                            className="hover:text-danger"
                                            onClick={() => openDeleteDialog(product)}
                                            title="Delete Product"
                                            aria-label={`Delete ${product.name}`}
                                            aria-haspopup="dialog"
                                        >
                                            <Trash2 className="h-5 w-5" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="flex items-center justify-between py-4">
                <p className="text-sm text-black dark:text-white">
                    Page {page} of {lastPage} ({total} products)
                </p>
                <div className="flex gap-2">
                    <button
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={loading || page <= 1}
                        className="rounded-md border border-stroke px-4 py-2 text-sm disabled:opacity-50 dark:border-strokedark dark:text-white"
                    >
                        Previous
                    </button>
                    <button
                        onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
                        disabled={loading || page >= lastPage}
                        className="rounded-md border border-stroke px-4 py-2 text-sm disabled:opacity-50 dark:border-strokedark dark:text-white"
                    >
                        Next
                    </button>
                </div>
            </div>

            <dialog
                ref={deleteDialog}
                role="alertdialog"
                aria-labelledby="delete-product-title"
                aria-describedby="delete-product-description"
                onCancel={(event) => { if (deleting) event.preventDefault(); }}
                onClose={() => setProductToDelete(null)}
                className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-stroke bg-white p-6 text-black shadow-default backdrop:bg-black/50 dark:border-strokedark dark:bg-boxdark dark:text-white"
            >
                <h2 id="delete-product-title" className="text-lg font-semibold">Delete product?</h2>
                <p id="delete-product-description" className="mt-2 text-sm text-body dark:text-bodydark">
                    <strong className="break-words text-black dark:text-white">{productToDelete?.name}</strong>
                    {productToDelete?.sku && ` (${productToDelete.sku})`} will be permanently removed from the shop.
                </p>
                {deleteError && (
                    <p role="alert" className="mt-4 rounded border border-danger/30 bg-danger/10 px-3 py-2 text-sm">
                        {deleteError}
                    </p>
                )}
                <div className="mt-6 flex justify-end gap-3">
                    <button
                        type="button"
                        onClick={() => deleteDialog.current?.close()}
                        disabled={deleting}
                        className="rounded-md border border-stroke px-4 py-2 text-sm font-medium disabled:opacity-50 dark:border-strokedark"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleDelete}
                        disabled={deleting}
                        className="rounded-md bg-danger px-4 py-2 text-sm font-medium text-white hover:bg-opacity-90 disabled:opacity-50"
                    >
                        {deleting ? "Deleting…" : "Delete product"}
                    </button>
                </div>
            </dialog>
            <ToastContainer />
        </div>
    );
};

export default ProductsTable;
