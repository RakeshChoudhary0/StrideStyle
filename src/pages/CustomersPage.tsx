import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { getCustomers } from "@/services/api";
import { formatDateShort, formatINR } from "@/lib/utils";
import type { CustomerSummary } from "@/types";
import { Card } from "@/components/ui/Card";
import { DataTable, type DataTableColumnDef } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/Badge";

export const CustomersPage: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = React.useState("");
  const [verified, setVerified] = React.useState<"all" | "verified" | "unverified">(
    "all"
  );
  const [spendRange, setSpendRange] = React.useState<
    "all" | "under_5k" | "5k_15k" | "above_15k"
  >("all");

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ["customers", { search, verified, spendRange }],
    queryFn: () => getCustomers({ search, verified, spendRange }),
  });

  const columns: DataTableColumnDef<CustomerSummary>[] = [
    {
      accessorKey: "name",
      header: "Customer",
      cell: ({ row }) => {
        const initials = row.original.name
          .split(" ")
          .map((n) => n[0])
          .join("")
          .slice(0, 2)
          .toUpperCase();
        return (
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-[#4F46E5] dark:bg-indigo-950/60 dark:text-indigo-300 text-xs font-semibold shrink-0">
              {initials}
            </span>
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                {row.original.name}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {row.original.city}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "email",
      header: "Email",
      cell: ({ row }) => (
        <span className="text-xs text-[var(--text-secondary)]">
          {row.original.email}
        </span>
      ),
    },
    {
      accessorKey: "phone",
      header: "Phone",
      cell: ({ row }) => (
        <span className="text-xs tabular-nums text-[var(--text-secondary)]">
          {row.original.phone}
        </span>
      ),
    },
    {
      accessorKey: "isVerified",
      header: "Status",
      cell: ({ row }) => (
        <StatusBadge
          status={row.original.isVerified ? "verified" : "unverified"}
        />
      ),
    },
    {
      accessorKey: "totalOrders",
      header: "Orders",
      cell: ({ row }) => (
        <span className="text-xs font-medium tabular-nums">
          {row.original.totalOrders}
        </span>
      ),
    },
    {
      accessorKey: "totalSpent",
      header: "Total Spent",
      cell: ({ row }) => (
        <span className="text-xs font-semibold tabular-nums">
          {formatINR(row.original.totalSpent)}
        </span>
      ),
    },
    {
      id: "createdAt",
      accessorFn: (row) => row.createdAt.getTime(),
      header: "Joined",
      cell: ({ row }) => (
        <span className="text-xs text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
          {formatDateShort(row.original.createdAt)}
        </span>
      ),
    },
    {
      id: "lastOrderDate",
      accessorFn: (row) => row.lastOrderDate?.getTime() ?? 0,
      header: "Last Order",
      cell: ({ row }) => (
        <span className="text-xs text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
          {row.original.lastOrderDate
            ? formatDateShort(row.original.lastOrderDate)
            : "—"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        description="Registered shoppers across India, verification state, and lifetime value."
      />

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[220px]">
            <Input
              placeholder="Search name, email, phone, or city..."
              leftIcon={<Search className="h-3.5 w-3.5" />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="w-44">
            <Select
              aria-label="Filter by verification"
              value={verified}
              onChange={(e) =>
                setVerified(e.target.value as "all" | "verified" | "unverified")
              }
              options={[
                { value: "all", label: "All Verification" },
                { value: "verified", label: "Verified Only" },
                { value: "unverified", label: "Unverified Only" },
              ]}
            />
          </div>
          <div className="w-44">
            <Select
              aria-label="Filter by spend range"
              value={spendRange}
              onChange={(e) =>
                setSpendRange(
                  e.target.value as "all" | "under_5k" | "5k_15k" | "above_15k"
                )
              }
              options={[
                { value: "all", label: "Spend: Any" },
                { value: "under_5k", label: "Under ₹5,000" },
                { value: "5k_15k", label: "₹5,000 – ₹15,000" },
                { value: "above_15k", label: "Above ₹15,000" },
              ]}
            />
          </div>
        </div>
      </Card>

      {isLoading ? (
        <TableSkeleton rows={8} cols={8} />
      ) : customers.length === 0 ? (
        <EmptyState
          title="No customers found"
          description="No customer profiles matched your current search or spend filter."
          actionLabel="Clear Filters"
          onAction={() => {
            setSearch("");
            setVerified("all");
            setSpendRange("all");
          }}
        />
      ) : (
        <DataTable
          data={customers}
          columns={columns}
          getRowId={(r) => r.id}
          onRowClick={(row) => navigate(`/customers/${row.id}`)}
        />
      )}
    </div>
  );
};
