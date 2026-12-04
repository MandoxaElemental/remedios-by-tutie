"use client";

import { useState } from "react";
import { Plus, Trash2, ChevronDown, ChevronUp } from "lucide-react";

export type ItemOption = {
  id?: string;
  name: string;
  price_adjustment: number;
  is_active: boolean;
};

export type OptionGroup = {
  id?: string;
  name: string;
  selection_type: "single" | "multiple";
  is_required: boolean;
  min_selections: number;
  max_selections: number | null;
  options: ItemOption[];
};

type Props = {
  groups: OptionGroup[];
  onChange: (groups: OptionGroup[]) => void;
};

const createOption = (): ItemOption => ({
  name: "",
  price_adjustment: 0,
  is_active: true,
});

const createGroup = (): OptionGroup => ({
  name: "",
  selection_type: "single",
  is_required: false,
  min_selections: 0,
  max_selections: 1,
  options: [createOption()],
});

export default function OptionGroupEditor({ groups, onChange }: Props) {
  const [expandedGroups, setExpandedGroups] = useState<number[]>([0]);

  function updateGroup(index: number, updates: Partial<OptionGroup>) {
    onChange(
      groups.map((group, i) =>
        i === index ? { ...group, ...updates } : group,
      ),
    );
  }

  function addGroup() {
    onChange([...groups, createGroup()]);
    setExpandedGroups((current) => [...current, groups.length]);
  }

  function removeGroup(index: number) {
    onChange(groups.filter((_, i) => i !== index));
    setExpandedGroups((current) =>
      current.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i)),
    );
  }

  function addOption(groupIndex: number) {
    const updated = groups.map((group, i) =>
      i === groupIndex
        ? { ...group, options: [...group.options, createOption()] }
        : group,
    );

    onChange(updated);
  }

  function updateOption(
    groupIndex: number,
    optionIndex: number,
    updates: Partial<ItemOption>,
  ) {
    onChange(
      groups.map((group, i) =>
        i === groupIndex
          ? {
              ...group,
              options: group.options.map((option, j) =>
                j === optionIndex ? { ...option, ...updates } : option,
              ),
            }
          : group,
      ),
    );
  }

  function removeOption(groupIndex: number, optionIndex: number) {
    onChange(
      groups.map((group, i) =>
        i === groupIndex
          ? {
              ...group,
              options: group.options.filter((_, j) => j !== optionIndex),
            }
          : group,
      ),
    );
  }

  function toggleExpanded(index: number) {
    setExpandedGroups((current) =>
      current.includes(index)
        ? current.filter((i) => i !== index)
        : [...current, index],
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-(--admin-text)">
            Customization Options
          </h3>
          <p className="mt-1 text-xs text-(--admin-muted)">
            Let customers customize sizes, flavors, and add-ons.
          </p>
        </div>

        <button
          type="button"
          onClick={addGroup}
          className="cursor-pointer flex items-center gap-2 rounded-lg border border-(--admin-border) px-3 py-2 text-sm font-medium hover:bg-(--admin-hover)"
        >
          <Plus size={16} />
          Add Group
        </button>
      </div>

      {groups.length === 0 && (
        <div className="rounded-lg border border-dashed border-(--admin-border) p-6 text-center">
          <p className="text-sm text-(--admin-muted)">
            No customization options yet.
          </p>
          <p className="mt-1 text-xs text-(--admin-muted)">
            Add a group if customers should be able to customize this item.
          </p>
        </div>
      )}

      {groups.map((group, groupIndex) => {
        const expanded = expandedGroups.includes(groupIndex);

        return (
          <div
            key={groupIndex}
            className="overflow-hidden rounded-xl border border-(--admin-border)"
          >
            <div className="flex items-center justify-between bg-(--admin-hover) px-4 py-3">
              <button
                type="button"
                onClick={() => toggleExpanded(groupIndex)}
                className="cursor-pointer flex flex-1 items-center gap-2 text-left"
              >
                {expanded ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
                <span className="text-sm font-semibold">
                  {group.name || `Option Group ${groupIndex + 1}`}
                </span>
                <span className="text-xs text-(--admin-muted)">
                  ({group.options.length} options)
                </span>
              </button>

              <button
                type="button"
                onClick={() => removeGroup(groupIndex)}
                className="cursor-pointer rounded-md p-2 text-red-500 hover:bg-red-50"
                aria-label="Remove option group"
              >
                <Trash2 size={16} />
              </button>
            </div>

            {expanded && (
              <div className="space-y-4 p-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Group Name
                  </label>
                  <input
                    value={group.name}
                    onChange={(e) =>
                      updateGroup(groupIndex, { name: e.target.value })
                    }
                    placeholder="e.g. Choose a Flavor"
                    className="w-full rounded-lg border border-(--admin-border) px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Selection Type
                    </label>
                    <select
                      value={group.selection_type}
                      onChange={(e) => {
                        const type = e.target.value as "single" | "multiple";
                        updateGroup(groupIndex, {
                          selection_type: type,
                          max_selections: type === "single" ? 1 : null,
                          min_selections:
                            type === "single"
                              ? Math.min(group.min_selections, 1)
                              : group.min_selections,
                        });
                      }}
                      className="w-full rounded-lg border border-(--admin-border) px-3 py-2 text-sm"
                    >
                      <option value="single">Single Selection</option>
                      <option value="multiple">Multiple Selections</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Maximum Selections
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={group.max_selections ?? ""}
                      disabled={group.selection_type === "single"}
                      onChange={(e) =>
                        updateGroup(groupIndex, {
                          max_selections: e.target.value
                            ? Number(e.target.value)
                            : null,
                        })
                      }
                      placeholder="Unlimited"
                      className="w-full rounded-lg border border-(--admin-border) px-3 py-2 text-sm disabled:bg-gray-100"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={group.is_required}
                    onChange={(e) =>
                      updateGroup(groupIndex, {
                        is_required: e.target.checked,
                        min_selections: e.target.checked
                          ? Math.max(1, group.min_selections)
                          : 0,
                      })
                    }
                  />
                  Customers must select an option
                </label>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold">Options</h4>
                    <button
                      type="button"
                      onClick={() => addOption(groupIndex)}
                      className="cursor-pointer flex items-center gap-1 text-sm font-medium text-(--admin-text) hover:underline"
                    >
                      <Plus size={15} />
                      Add Option
                    </button>
                  </div>

                  {group.options.map((option, optionIndex) => (
                    <div
                      key={optionIndex}
                      className="grid grid-cols-1 items-end gap-3 rounded-lg bg-(--admin-hover) p-3 sm:grid-cols-[1fr_130px_auto]"
                    >
                      <div>
                        <label className="mb-1 block text-xs font-medium">
                          Option Name
                        </label>
                        <input
                          value={option.name}
                          onChange={(e) =>
                            updateOption(groupIndex, optionIndex, {
                              name: e.target.value,
                            })
                          }
                          placeholder="e.g. Chocolate"
                          className="w-full rounded-lg border border-(--admin-border) bg-white px-3 py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium">
                          Extra Price ($)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={option.price_adjustment}
                          onChange={(e) =>
                            updateOption(groupIndex, optionIndex, {
                              price_adjustment: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-lg border border-(--admin-border) bg-white px-3 py-2 text-sm"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => removeOption(groupIndex, optionIndex)}
                        className="cursor-pointer rounded-lg p-2 text-red-500 hover:bg-red-50"
                        aria-label="Remove option"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
