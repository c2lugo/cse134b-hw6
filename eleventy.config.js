module.exports = function (eleventyConfig) {
    // Copy the assets the pages need into the build output
    eleventyConfig.addPassthroughCopy({ "src/portfolio.css": "portfolio.css" });
    eleventyConfig.addPassthroughCopy({ "src/theme.js": "theme.js" });
    eleventyConfig.addPassthroughCopy({ "src/form.js": "form.js" });
    eleventyConfig.addPassthroughCopy({ "src/github-panel.js": "github-panel.js" });
    eleventyConfig.addPassthroughCopy({ "src/github-panel.css": "github-panel.css" });
    
    return {
        dir: {
            input: "src",
            output: "_site",
        },
    };
};