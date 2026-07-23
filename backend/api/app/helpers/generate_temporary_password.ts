import { randomInt } from 'node:crypto'

const UPPERCASE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const LOWERCASE_LETTERS = 'abcdefghijkmnopqrstuvwxyz'
const NUMBERS = '23456789'
const SPECIAL_CHARACTERS = '@$!%*?&'
const ALPHANUMERIC_CHARACTERS = UPPERCASE_LETTERS + LOWERCASE_LETTERS + NUMBERS
const REQUIRED_CHARACTER_GROUPS = [UPPERCASE_LETTERS, LOWERCASE_LETTERS, NUMBERS] as const

function randomCharacter(characters: string): string {
  return characters[randomInt(characters.length)]
}

export function generateTemporaryPassword(length: number = 12): string {
  const minimumLength = REQUIRED_CHARACTER_GROUPS.length + 1
  if (!Number.isInteger(length) || length < minimumLength) {
    throw new RangeError(`Temporary password length must be at least ${minimumLength}`)
  }

  const password = [
    ...REQUIRED_CHARACTER_GROUPS.map(randomCharacter),
    randomCharacter(SPECIAL_CHARACTERS),
  ]

  while (password.length < length) {
    password.push(randomCharacter(ALPHANUMERIC_CHARACTERS))
  }

  for (let index = password.length - 1; index > 0; index--) {
    const swapIndex = randomInt(index + 1)
    ;[password[index], password[swapIndex]] = [password[swapIndex], password[index]]
  }

  return password.join('')
}
