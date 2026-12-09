import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { Suspense } from "react";
import DropMenu, { type MenuCategory, type MenuItem } from "./DropMenu";

type PickupDate = {
  id: string;
  pickup_date: string;
  pickup_start_time: string;
  pickup_end_time: string;
};

type DropPageProps = {
  params: Promise<{ slug: string }>;
};

export default function DropPage({ params }: DropPageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-(--storefront-bg) p-8">
          <div className="mx-auto max-w-7xl animate-pulse">
            <div className="h-8 w-48 rounded bg-[#E5E0D8]" />
            <div className="mt-8 h-64 rounded-2xl bg-[#E5E0D8]" />
          </div>
        </main>
      }
    >
      <DropPageContent params={params} />
    </Suspense>
  );
}

async function DropPageContent({ params }: DropPageProps) {
  await connection();

  const { slug } = await params;
  const supabase = await createClient();

  // 1. Load the public, published drop.
  const { data: drop, error: dropError } = await supabase
    .from("drops")
    .select(
      `
  id,
  name,
  slug,
  description,
  banner_image_path,
  pickup_date,
  pickup_start_time,
  pickup_end_time,
  pickup_location
`,
    )
    .eq("slug", slug)
    .eq("status", "published")
    .eq("visibility", "public")
    .maybeSingle();

  if (dropError) {
    console.error("Error loading drop:", dropError);
  }

  if (!drop) {
    notFound();
  }

  // 2. Load pickup dates.
  const { data: pickupDates, error: pickupError } = await supabase
    .from("drop_pickup_dates")
    .select("id, pickup_date, pickup_start_time, pickup_end_time")
    .eq("drop_id", drop.id)
    .order("pickup_date", { ascending: true });

  if (pickupError) {
    console.error("Error loading pickup dates:", pickupError);
  }

  // Support older drops that use the pickup fields directly on drops.
  const dates: PickupDate[] =
    pickupDates && pickupDates.length > 0
      ? pickupDates
      : drop.pickup_date
        ? [
            {
              id: "legacy",
              pickup_date: drop.pickup_date,
              pickup_start_time: drop.pickup_start_time ?? "",
              pickup_end_time: drop.pickup_end_time ?? "",
            },
          ]
        : [];

  // 3. Load available items assigned to this drop.
  const { data: dropItems, error: dropItemsError } = await supabase
    .from("drop_items")
    .select(
      "item_id, price_override, quantity_limit, is_available, display_order",
    )
    .eq("drop_id", drop.id)
    .eq("is_available", true)
    .order("display_order", { ascending: true });

  if (dropItemsError) {
    console.error("Error loading drop items:", dropItemsError);
  }

  const itemIds = [...new Set((dropItems ?? []).map((item) => item.item_id))];

  let menuItems: MenuItem[] = [];
  let categories: MenuCategory[] = [];

  if (itemIds.length > 0) {
    // 4. Load the item details and images.
    const { data: items, error: itemsError } = await supabase
      .from("items")
      .select(
        `
  id,
  name,
  description,
  description,
allow_special_instructions,
special_instructions_label,
special_instructions_max_length,
  base_price,
  category_id,
  item_images (
    storage_path,
    alt_text,
    is_primary,
    display_order
  ),
  option_groups (
    id,
    name,
    selection_type,
    is_required,
    min_selections,
    max_selections,
    display_order,
    item_options (
      id,
      name,
      price_adjustment,
      is_active,
      display_order
    )
  )
`,
      )
      .in("id", itemIds)
      .eq("is_active", true);

    if (itemsError) {
      console.error("Error loading items:", itemsError);
    }

    // 5. Load many-to-many item/category assignments.
    const { data: itemCategoryRows, error: itemCategoriesError } =
      await supabase
        .from("item_categories")
        .select("item_id, category_id")
        .in("item_id", itemIds);

    if (itemCategoriesError) {
      console.error("Error loading item categories:", itemCategoriesError);
    }

    // Include legacy items.category_id assignments as well.
    const categoryIds = [
      ...new Set([
        ...(items ?? [])
          .map((item) => item.category_id)
          .filter((id): id is string => Boolean(id)),
        ...(itemCategoryRows ?? []).map((row) => row.category_id),
      ]),
    ];

    let categoryRows: {
      id: string;
      name: string;
      display_order: number;
    }[] = [];

    if (categoryIds.length > 0) {
      const { data, error: categoriesError } = await supabase
        .from("categories")
        .select("id, name, display_order")
        .in("id", categoryIds)
        .eq("is_active", true)
        .order("display_order", { ascending: true });

      if (categoriesError) {
        console.error("Error loading categories:", categoriesError);
      }

      categoryRows = data ?? [];
    }

    categories = categoryRows.map((category) => ({
      id: category.id,
      name: category.name,
      displayOrder: category.display_order,
    }));

    const dropItemMap = new Map(
      (dropItems ?? []).map((item) => [item.item_id, item]),
    );

    const categoryMap = new Map(
      categoryRows.map((category) => [category.id, category]),
    );

    const itemCategoryMap = new Map<string, Set<string>>();

    for (const row of itemCategoryRows ?? []) {
      if (!itemCategoryMap.has(row.item_id)) {
        itemCategoryMap.set(row.item_id, new Set());
      }

      itemCategoryMap.get(row.item_id)!.add(row.category_id);
    }

    menuItems = (items ?? [])
      .map((item) => {
        const dropItem = dropItemMap.get(item.id);

        if (!dropItem) return null;

        const assignedCategoryIds = new Set(itemCategoryMap.get(item.id) ?? []);

        if (item.category_id) {
          assignedCategoryIds.add(item.category_id);
        }

        const itemCategories = [...assignedCategoryIds]
          .map((id) => categoryMap.get(id))
          .filter((category): category is NonNullable<typeof category> =>
            Boolean(category),
          )
          .sort((a, b) => a.display_order - b.display_order)
          .map((category) => ({
            id: category.id,
            name: category.name,
          }));

        const images = [...(item.item_images ?? [])].sort(
          (a, b) =>
            Number(b.is_primary) - Number(a.is_primary) ||
            a.display_order - b.display_order,
        );

        const imagePath = images[0]?.storage_path ?? null;

        const imageUrl = imagePath
          ? supabase.storage.from("product-images").getPublicUrl(imagePath).data
              .publicUrl
          : null;

        const optionGroups = [...(item.option_groups ?? [])]
          .sort((a, b) => a.display_order - b.display_order)
          .map((group) => ({
            id: group.id,
            name: group.name,
            selectionType: group.selection_type as "single" | "multiple",
            isRequired: group.is_required,
            minSelections: group.min_selections,
            maxSelections: group.max_selections,
            options: [...(group.item_options ?? [])]
              .filter((option) => option.is_active)
              .sort((a, b) => a.display_order - b.display_order)
              .map((option) => ({
                id: option.id,
                name: option.name,
                priceAdjustment: Number(option.price_adjustment),
              })),
          }))
          .filter((group) => group.options.length > 0);

        return {
          id: item.id,
          name: item.name,
          description: item.description,
          allowSpecialInstructions: item.allow_special_instructions,
          specialInstructionsLabel: item.special_instructions_label,
          specialInstructionsMaxLength: item.special_instructions_max_length,
          price: Number(dropItem.price_override ?? item.base_price),
          imageUrl,
          imageAlt: images[0]?.alt_text ?? item.name,
          categories: itemCategories,
          displayOrder: dropItem.display_order,
          quantityLimit: dropItem.quantity_limit,
          optionGroups,
        };
      })
      .filter((item): item is MenuItem => item !== null)
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }

  const bannerUrl = drop.banner_image_path
    ? supabase.storage.from("drop-images").getPublicUrl(drop.banner_image_path)
        .data.publicUrl
    : null;

  return (
    <main className="min-h-screen bg-(--storefront-bg)">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-4">
          {/* Drop information */}
          <aside className="self-start lg:sticky lg:top-6 lg:col-span-1">
            <div className="overflow-hidden rounded-2xl border border-(--storefront-border) bg-white shadow-sm lg:max-h-[calc(100vh-3rem)]">
              {/* Sticky Back Home */}
              <div className="sticky top-0 z-20 border-b border-white/15 bg-[#095E8E] px-5 py-4">
                <a
                  href="/"
                  className="inline-flex items-center gap-2 text-sm font-medium text-white transition-colors hover:text-white/75"
                >
                  <span aria-hidden="true">←</span>
                  Back to Home
                </a>
              </div>

              {/* Scrollable Sidebar Content */}
              <div className="overflow-y-auto lg:max-h-[calc(100vh-7rem)] lg:overscroll-contain">
                {/* Drop Banner */}
                {bannerUrl && (
                  <div className="relative aspect-4/3 overflow-hidden">
                    <img
                      src={bannerUrl}
                      alt={drop.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

                <div className="space-y-5 bg-white p-5">
                  {/* Drop Title */}
                  <div>
                    <h1 className="text-2xl font-semibold text-[#095E8E]">
                      {drop.name}
                    </h1>

                    {drop.description && (
                      <p className="mt-3 text-sm leading-6 text-(--storefront-text)/75">
                        {drop.description}
                      </p>
                    )}
                  </div>

                  {/* Pickup Dates */}
                  {dates.length > 0 && (
                    <div className="border-t border-(--storefront-border) pt-4">
                      <h2 className="font-semibold text-[#095E8E]">
                        Pickup Dates
                      </h2>

                      <div className="mt-3 space-y-3">
                        {dates.map((date) => (
                          <div key={date.id}>
                            <p className="text-sm font-medium text-(--storefront-text)">
                              {new Date(
                                `${date.pickup_date}T12:00:00`,
                              ).toLocaleDateString("en-US", {
                                weekday: "long",
                                month: "long",
                                day: "numeric",
                                timeZone: "America/Los_Angeles",
                              })}
                            </p>

                            <p className="mt-1 text-sm text-(--storefront-text)/70">
                              {formatTime(date.pickup_start_time)} –{" "}
                              {formatTime(date.pickup_end_time)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Pickup Location */}
                  {drop.pickup_location && (
                    <div className="border-t border-(--storefront-border) pt-4">
                      <h2 className="font-semibold text-[#095E8E]">
                        Pickup Location
                      </h2>

                      <p className="mt-2 text-sm text-(--storefront-text)/75">
                        {drop.pickup_location}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </aside>

          {/* Drop menu */}
          <section className="lg:col-span-3">
            <DropMenu
              items={menuItems}
              categories={categories}
              dropId={drop.id}
              pickupDates={dates}
            />
          </section>
        </div>
      </div>
    </main>
  );
}

function formatTime(time: string) {
  if (!time) return "";

  const [hours, minutes] = time.split(":");
  const date = new Date();
  date.setHours(Number(hours), Number(minutes), 0, 0);

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}
