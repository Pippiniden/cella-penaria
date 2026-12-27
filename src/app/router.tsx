import { createHashRouter } from 'react-router';
import { CookScreen } from '../ui/screens/cook/CookScreen';
import { PartEditorScreen } from '../ui/screens/editor/PartEditor';
import { RecipeEditorScreen } from '../ui/screens/editor/RecipeEditorScreen';
import { HomeScreen } from '../ui/screens/home/HomeScreen';
import { PickIngredientsScreen } from '../ui/screens/question/PickIngredientsScreen';
import { QuestionScreen } from '../ui/screens/question/QuestionScreen';
import { RecipeDetailScreen } from '../ui/screens/recipe-detail/RecipeDetailScreen';
import { RecipeImportScreen } from '../ui/screens/recipes/RecipeImportScreen';
import { RecipesScreen } from '../ui/screens/recipes/RecipesScreen';
import { IngredientEditScreen } from '../ui/screens/settings/IngredientEditScreen';
import { IngredientsScreen } from '../ui/screens/settings/IngredientsScreen';
import { OrderedListScreen } from '../ui/screens/settings/OrderedListScreen';
import { PartsScreen } from '../ui/screens/settings/PartsScreen';
import { SettingsScreen } from '../ui/screens/settings/SettingsScreen';
import { TagAxesScreen, TagAxisEditScreen } from '../ui/screens/settings/TagAxisScreens';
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
      { path: 'cook/:id', element: <CookScreen /> },
      { path: 'question', element: <QuestionScreen /> },
      { path: 'question/ingredients', element: <PickIngredientsScreen /> },
      { path: 'edit/recipe/new', element: <RecipeEditorScreen key="new" /> },
      { path: 'edit/recipe/:id', element: <RecipeEditorScreen /> },
      { path: 'edit/part/new', element: <PartEditorScreen key="new" /> },
      { path: 'edit/part/:id', element: <PartEditorScreen /> },
      { path: 'shopping', element: <ShoppingScreen /> },
      { path: 'settings', element: <SettingsScreen /> },
      { path: 'settings/ingredients', element: <IngredientsScreen /> },
      { path: 'settings/ingredients/new', element: <IngredientEditScreen /> },
      { path: 'settings/ingredients/:id', element: <IngredientEditScreen /> },
      { path: 'settings/parts', element: <PartsScreen /> },
      { path: 'settings/tags', element: <TagAxesScreen /> },
      { path: 'settings/tags/:id', element: <TagAxisEditScreen /> },
      { path: 'settings/locations', element: <OrderedListScreen key="locations" store="locations" /> },
      { path: 'settings/categories', element: <OrderedListScreen key="categories" store="categories" /> },
    ],
  },
]);
