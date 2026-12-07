
export function iconForPantry(category: PantryItem['category']) {
  switch (category) {
    case 'Vegetables':
      return 'veg_basket'
  
    case 'Protein':
      return 'meat_pack'

    default:
        return 'pantry_box'
  }
}
