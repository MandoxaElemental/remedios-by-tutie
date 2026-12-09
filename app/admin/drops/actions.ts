"use server";

import { createClient } from "@/lib/supabase/server";

type DeleteDropResult = {
  success: boolean;
  message: string;
};

export async function deleteDrop(dropId: string): Promise<DeleteDropResult> {
  const supabase = await createClient();

  // Get the banner path before deleting the Drop.
  const { data: drop, error: fetchError } = await supabase
    .from("drops")
    .select("id, banner_image_path")
    .eq("id", dropId)
    .single();

  if (fetchError || !drop) {
    return {
      success: false,
      message: "We couldn't find this Drop. Please refresh and try again.",
    };
  }

  // The database will block this if any orders reference the Drop.
  const { data: deletedDrops, error: deleteError } = await supabase
    .from("drops")
    .delete()
    .eq("id", dropId)
    .select("id");

  if (deleteError) {
    if (deleteError.code === "23503") {
      return {
        success: false,
        message:
          "This Drop has existing orders and cannot be deleted. Please archive it instead.",
      };
    }

    console.error("Error deleting Drop:", deleteError);

    return {
      success: false,
      message: "We couldn't delete this Drop. Please try again.",
    };
  }

  if (!deletedDrops || deletedDrops.length === 0) {
    return {
      success: false,
      message:
        "The Drop wasn't deleted. Please check your admin permissions and try again.",
    };
  }

  // Remove the banner image after the database deletion succeeds.
  if (drop.banner_image_path) {
    const { error: storageError } = await supabase.storage
      .from("drop-images")
      .remove([drop.banner_image_path]);

    if (storageError) {
      console.error("Error removing Drop banner:", storageError);

      return {
        success: true,
        message:
          "The Drop was deleted, but its banner image couldn't be removed.",
      };
    }
  }

  return {
    success: true,
    message: "Drop deleted successfully.",
  };
}
