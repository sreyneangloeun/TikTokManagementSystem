package edu.reellab.dto;

public record VideoSummary(Long id, String title, String caption, long fileSize, String contentType, String thumbnailType, long viewCount, String username) {}
