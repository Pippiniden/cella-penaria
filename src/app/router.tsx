import { createHashRouter } from 'react-router';
import { HomeScreen } from '../ui/screens/home/HomeScreen';
import { RecipeDetailScreen } from '../ui/screens/recipe-detail/RecipeDetailScreen';
import { RecipeImportScreen } from '../ui/screens/recipes/RecipeImportScreen';
import { RecipesScreen } from '../ui/screens/recipes/RecipesScreen';
import { IngredientEditScreen } from '../ui/screens/settings/IngredientEditScreen';
import { IngredientsScreen } from '../ui/screens/settings/IngredientsScreen';
import { OrderedListScreen } from '../ui/screens/settings/OrderedListScreen';
import { SettingsScreen } from '../ui/screens/settings/SettingsScreen';
import { ShoppingScreen } from '../ui/screens/shopping/ShoppingScreen';
import { StockScreen } from '../ui/screens/stock/StockScreen';
import { AppLayout } from './AppLayout';

// 画面遷移。docs/spec.md > 画面遷移
// GitHub Pages は途中の URL で再読み込みすると 404 になるため、ハッシュ方式（#/recipes）にする。

export const router = createHashRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomeScreen /> },
      { path: 'stock', element: <StockScreen /> },
      { path: 'recipes', element: <RecipesScreen /> },
      { path: 'recipes/import', element: <RecipeImportScreen /> },
      { path: 'recipes/:id', element: <RecipeDetailScreen /> },
      { path: 'shopping', element: <ShoppingScreen /> },
      { path: 'settings', element: <SettingsScreen /> },
      { path: 'settings/ingredients', element: <IngredientsScreen /> },
      { path: 'settings/ingredients/new', element: <IngredientEditScreen /> },
      { path: 'settings/ingredients/:id', element: <IngredientEditScreen /> },
      { path: 'settings/locations', element: <OrderedListScreen key="locations" store="locations" /> },
      { path: 'settings/categories', element: <OrderedListScreen key="categories" store="categories" /> },
    ],
  },
]);
