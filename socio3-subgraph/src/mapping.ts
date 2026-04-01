import { BigInt, BigDecimal, Bytes } from "@graphprotocol/graph-ts"
import {
  PostCreated,
  PostRemoved
} from "../generated/PostContract/PostContract"
import {
  PostLiked,
  PostUnliked,
  UserFollowed,
  UserUnfollowed,
  PostTipped as PostTippedEvent
} from "../generated/SocialContract/SocialContract"
import {
  ProfileCreated,
  ProfileUpdated
} from "../generated/ProfileContract/ProfileContract"
import { Post, User, Follow, Like, Tip } from "../generated/schema"

// ─── Helper Functions ─────────────────────────────────────────────────────────

function getOrCreateUser(address: string): User {
  let user = User.load(address)
  if (!user) {
    user = new User(address)
    user.followerCount = BigInt.fromI32(0)
    user.followingCount = BigInt.fromI32(0)
    user.totalTipsReceived = BigDecimal.fromString("0")
    user.save()
  }
  return user
}

function weiToPol(wei: BigInt): BigDecimal {
  return wei.toBigDecimal().div(BigDecimal.fromString("1000000000000000000"))
}

// ─── PostContract Handlers ───────────────────────────────────────────────────

export function handlePostCreated(event: PostCreated): void {
  let post = new Post(event.params.postId.toString())
  let author = getOrCreateUser(event.params.author.toHexString())

  post.author = author.id
  post.ipfsHash = event.params.ipfsHash
  post.timestamp = event.params.timestamp
  post.likesCount = BigInt.fromI32(0)
  post.tipsTotal = BigDecimal.fromString("0")
  post.reportCount = BigInt.fromI32(0)
  post.isRemoved = false
  post.save()
}

export function handlePostRemoved(event: PostRemoved): void {
  let post = Post.load(event.params.postId.toString())
  if (post) {
    post.isRemoved = true
    post.removalReason = event.params.reason
    post.save()
  }
}

// ─── SocialContract Handlers ────────────────────────────────────────────────

export function handlePostLiked(event: PostLiked): void {
  let post = Post.load(event.params.postId.toString())
  if (post) {
    post.likesCount = post.likesCount.plus(BigInt.fromI32(1))
    post.save()

    let likeId = event.params.postId.toString() + "-" + event.params.liker.toHexString()
    let like = new Like(likeId)
    like.post = post.id
    like.liker = event.params.liker
    like.timestamp = event.block.timestamp
    like.save()
  }
}

export function handlePostUnliked(event: PostUnliked): void {
  let post = Post.load(event.params.postId.toString())
  if (post) {
    if (post.likesCount.gt(BigInt.fromI32(0))) {
      post.likesCount = post.likesCount.minus(BigInt.fromI32(1))
    } else {
      post.likesCount = BigInt.fromI32(0)
    }
    post.save()

    // No action needed for Like entity removal usually, but can be done if desired
  }
}

export function handleUserFollowed(event: UserFollowed): void {
  let follower = getOrCreateUser(event.params.follower.toHexString())
  let followed = getOrCreateUser(event.params.followed.toHexString())

  follower.followingCount = follower.followingCount.plus(BigInt.fromI32(1))
  followed.followerCount = followed.followerCount.plus(BigInt.fromI32(1))

  follower.save()
  followed.save()

  let followId = event.params.follower.toHexString() + "-" + event.params.followed.toHexString()
  let follow = new Follow(followId)
  follow.follower = follower.id
  follow.followed = followed.id
  follow.timestamp = event.block.timestamp
  follow.save()
}

export function handleUserUnfollowed(event: UserUnfollowed): void {
  let follower = User.load(event.params.follower.toHexString())
  let followed = User.load(event.params.unfollowed.toHexString())

  if (follower) {
    if (follower.followingCount.gt(BigInt.fromI32(0))) {
      follower.followingCount = follower.followingCount.minus(BigInt.fromI32(1))
    }
    follower.save()
  }

  if (followed) {
    if (followed.followerCount.gt(BigInt.fromI32(0))) {
      followed.followerCount = followed.followerCount.minus(BigInt.fromI32(1))
    }
    followed.save()
  }
}

export function handlePostTipped(event: PostTippedEvent): void {
  let post = Post.load(event.params.postId.toString())
  if (post) {
    let polAmount = weiToPol(event.params.amount)
    post.tipsTotal = post.tipsTotal.plus(polAmount)
    post.save()

    let recipient = getOrCreateUser(event.params.recipient.toHexString())
    recipient.totalTipsReceived = recipient.totalTipsReceived.plus(polAmount)
    recipient.save()

    let tipId = event.transaction.hash.toHexString() + "-" + event.params.postId.toString()
    let tip = new Tip(tipId)
    tip.post = post.id
    tip.tipper = event.params.tipper
    tip.recipient = event.params.recipient
    tip.amount = polAmount
    tip.timestamp = event.block.timestamp
    tip.save()
  }
}

// ─── ProfileContract Handlers ────────────────────────────────────────────────

export function handleProfileCreated(event: ProfileCreated): void {
  let user = getOrCreateUser(event.params.user.toHexString())
  user.username = event.params.username
  user.profileIpfsHash = event.params.ipfsHash
  user.profileUpdatedAt = event.params.timestamp
  user.save()
}

export function handleProfileUpdated(event: ProfileUpdated): void {
  let user = getOrCreateUser(event.params.user.toHexString())
  user.profileIpfsHash = event.params.ipfsHash
  user.profileUpdatedAt = event.params.timestamp
  user.save()
}
