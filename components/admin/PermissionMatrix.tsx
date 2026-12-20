"use client";

import React, { useMemo, useState } from "react";
import type { PermissionGroup, PermissionItem } from "@/lib/permissions";
import { IconSearch, IconChevronDown, IconChevronRight } from "../icons";

interface PermissionMatrixProps {
  catalog: PermissionGroup[];
  selected: string[];
  onChange: (next: string[]) => void;
}

const PRIMARY_LABELS = new Set(["View", "Create", "Edit", "Delete"]);

export default function PermissionMatrix({
  catalog,
  selected,
  onChange,
}: PermissionMatrixProps) {
  const [search, setSearch] = useState("");
  const [expandedMore, setExpandedMore] = useState<Record<string, boolean>>({});

  const allCodes = useMemo(
    () =>
      catalog.flatMap((g) =>
        g.items.flatMap((item) => item.actions.map((a) => a.code))
      ),
    [catalog]
  );

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return catalog;
    return catalog
      .map((group) => {
        const groupMatches = group.group.toLowerCase().includes(q);
        if (groupMatches) return group;
        const items = group.items.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.actions.some(
              (a) =>
                a.label.toLowerCase().includes(q) ||
                a.code.toLowerCase().includes(q)
            )
        );
        return items.length > 0 ? { ...group, items } : null;
      })
      .filter((g): g is PermissionGroup => g !== null);
  }, [catalog, search]);

  const toggleCode = (item: PermissionItem, code: string, label: string) => {
    const next = new Set(selectedSet);
    const viewAction = item.actions.find((a) => a.label === "View");

    if (next.has(code)) {
      next.delete(code);
      // If unchecking View, also uncheck dependent actions in this row
      if (label === "View") {
        for (const a of item.actions) {
          next.delete(a.code);
        }
      }
    } else {
      next.add(code);
      // Auto-check View when any write/extra action is checked
      if (label !== "View" && viewAction) {
        next.add(viewAction.code);
      }
    }
    onChange(Array.from(next));
  };

  const toggleItemAll = (item: PermissionItem) => {
    const itemCodes = item.actions.map((a) => a.code);
    const allChecked = itemCodes.every((c) => selectedSet.has(c));
    const next = new Set(selectedSet);
    if (allChecked) {
      itemCodes.forEach((c) => next.delete(c));
    } else {
      itemCodes.forEach((c) => next.add(c));
    }
    onChange(Array.from(next));
  };

  const toggleGroupAll = (group: PermissionGroup) => {
    const groupCodes = group.items.flatMap((i) => i.actions.map((a) => a.code));
    const allChecked = groupCodes.every((c) => selectedSet.has(c));
    const next = new Set(selectedSet);
    if (allChecked) {
      groupCodes.forEach((c) => next.delete(c));
    } else {
      groupCodes.forEach((c) => next.add(c));
    }
    onChange(Array.from(next));
  };

  return (
    <div className="rounded-2xl border border-[#EAE3F7] bg-[#FAF8FE]/60 overflow-hidden">
      {/* Matrix Header */}
      <div className="px-4 py-3 bg-white border-b border-[#EAE3F7] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <span className="text-xs sm:text-sm font-extrabold text-[#171136]">
            Member Access Permissions
          </span>
          <span className="text-[11px] font-bold text-[#736E9B]">
            {selected.length} / {allCodes.length} selected
          </span>
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
          <div className="relative flex-1 sm:w-44">
            <IconSearch className="w-3.5 h-3.5 text-[#736E9B] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="w-full h-8 pl-8 pr-2.5 text-xs bg-[#F8F6FD] border border-[#EAE3F7] rounded-xl outline-none focus:border-[#FF4D6D] text-[#171136]"
            />
          </div>
          <button
            type="button"
            onClick={() => onChange(allCodes)}
            className="h-8 px-3 rounded-xl bg-[#FFF0F3] hover:bg-[#FFE0E6] text-[#FF4D6D] text-[11px] font-extrabold uppercase tracking-wide transition-colors cursor-pointer shrink-0"
          >
            SELECT ALL
          </button>
          <button
            type="button"
            onClick={() => onChange([])}
            className="h-8 px-3 rounded-xl bg-[#F3F1F8] hover:bg-[#E7E3F2] text-[#736E9B] text-[11px] font-extrabold uppercase tracking-wide transition-colors cursor-pointer shrink-0"
          >
            CLEAR
          </button>
        </div>
      </div>

      {/* Scrollable Groups */}
      <div className="max-h-[400px] overflow-y-auto p-3 space-y-3">
        {filteredCatalog.length === 0 ? (
          <p className="text-xs text-[#736E9B] text-center py-6">
            No matching permissions found.
          </p>
        ) : (
          filteredCatalog.map((group) => {
            const groupCodes = group.items.flatMap((i) =>
              i.actions.map((a) => a.code)
            );
            const groupCheckedCount = groupCodes.filter((c) =>
              selectedSet.has(c)
            ).length;
            const groupAllChecked =
              groupCodes.length > 0 && groupCheckedCount === groupCodes.length;

            return (
              <div
                key={group.key}
                className="bg-white rounded-2xl border border-[#EAE3F7] p-3.5 space-y-2.5"
              >
                {/* Group Header */}
                <label className="flex items-center gap-2.5 cursor-pointer select-none pb-2 border-b border-[#F3EFFA]">
                  <input
                    type="checkbox"
                    checked={groupAllChecked}
                    onChange={() => toggleGroupAll(group)}
                    className="w-4 h-4 accent-[#FF4D6D] rounded cursor-pointer"
                  />
                  <span className="text-xs font-extrabold text-[#171136]">
                    {group.group}
                  </span>
                  <span className="text-[11px] font-semibold text-[#736E9B]">
                    {groupCheckedCount}/{groupCodes.length}
                  </span>
                </label>

                {/* Module Items */}
                <div className="space-y-2.5">
                  {group.items.map((item) => {
                    const itemCodes = item.actions.map((a) => a.code);
                    const itemCheckedCount = itemCodes.filter((c) =>
                      selectedSet.has(c)
                    ).length;
                    const itemAllChecked =
                      itemCodes.length > 0 &&
                      itemCheckedCount === itemCodes.length;

                    const primaryActions = item.actions.filter((a) =>
                      PRIMARY_LABELS.has(a.label)
                    );
                    const extraActions = item.actions.filter(
                      (a) => !PRIMARY_LABELS.has(a.label)
                    );
                    const isMoreOpen = Boolean(expandedMore[item.key]);

                    return (
                      <div key={item.key} className="pl-2 space-y-1.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <label className="flex items-center gap-2 cursor-pointer select-none min-w-[170px]">
                            <input
                              type="checkbox"
                              checked={itemAllChecked}
                              onChange={() => toggleItemAll(item)}
                              className="w-3.5 h-3.5 accent-[#FF4D6D] rounded cursor-pointer"
                            />
                            <span className="text-xs font-bold text-[#171136]">
                              {item.label}
                            </span>
                            <span className="text-[10.5px] font-semibold text-[#8A84A6]">
                              {itemCheckedCount}/{itemCodes.length}
                            </span>
                          </label>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                            {(primaryActions.length > 0
                              ? primaryActions
                              : extraActions
                            ).map((act) => (
                              <label
                                key={act.code}
                                className="flex items-center gap-1.5 cursor-pointer select-none text-xs text-[#3B3468] font-medium"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedSet.has(act.code)}
                                  onChange={() =>
                                    toggleCode(item, act.code, act.label)
                                  }
                                  className="w-3.5 h-3.5 accent-[#FF4D6D] rounded cursor-pointer"
                                />
                                <span>{act.label}</span>
                              </label>
                            ))}
                          </div>
                        </div>

                        {primaryActions.length > 0 && extraActions.length > 0 && (
                          <div className="pl-5">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedMore((prev) => ({
                                  ...prev,
                                  [item.key]: !prev[item.key],
                                }))
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#736E9B] hover:text-[#171136] cursor-pointer"
                            >
                              {isMoreOpen ? (
                                <IconChevronDown className="w-3 h-3" />
                              ) : (
                                <IconChevronRight className="w-3 h-3" />
                              )}
                              <span>More actions ({extraActions.length})</span>
                            </button>

                            {isMoreOpen && (
                              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5 pl-4 py-1.5 bg-[#FAF8FE] rounded-xl border border-[#F0EBF8]">
                                {extraActions.map((act) => (
                                  <label
                                    key={act.code}
                                    className="flex items-center gap-1.5 cursor-pointer select-none text-[11.5px] text-[#3B3468] font-medium"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={selectedSet.has(act.code)}
                                      onChange={() =>
                                        toggleCode(item, act.code, act.label)
                                      }
                                      className="w-3.5 h-3.5 accent-[#FF4D6D] rounded cursor-pointer"
                                    />
                                    <span>{act.label}</span>
                                  </label>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
