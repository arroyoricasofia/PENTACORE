import { configApp } from '@adonisjs/eslint-config'
import eslintConfigPrettier from "eslint-config-prettier/flat";
export default [...configApp(), eslintConfigPrettier]
