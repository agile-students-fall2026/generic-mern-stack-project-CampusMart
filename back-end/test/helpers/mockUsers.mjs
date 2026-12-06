import { mock } from "node:test"
import User from "../../models/User.js"

export function mockUsers() {
    const users = new Map()

    const create = mock.method(User, "create", async (fields) => {
        const user = new User(fields)
        await user.validate()
        users.set(user.email, user)
        return user
    })

    const findOne = mock.method(User, "findOne", async ({ email }) => {
        return users.get(email) ?? null
    })

    return () => {
        create.mock.restore()
        findOne.mock.restore()
    }
}