package dev.mahlernim.timelinevisualizer.ui

import android.content.Context
import android.util.AttributeSet
import android.view.View
import android.view.ViewGroup
import kotlin.math.max

/**
 * Simple horizontal row that wraps children to a new line when the available width is exceeded,
 * avoiding single-line button truncation on narrow screens and larger font scales.
 */
class WrapRowLayout @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0,
) : ViewGroup(context, attrs, defStyleAttr) {

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val widthMode = MeasureSpec.getMode(widthMeasureSpec)
        val widthSize = MeasureSpec.getSize(widthMeasureSpec)
        val hasMaxWidth = widthMode != MeasureSpec.UNSPECIFIED
        val availableWidth = if (hasMaxWidth) {
            max(0, widthSize - paddingLeft - paddingRight)
        } else {
            Int.MAX_VALUE
        }
        val childWidthSpec = if (hasMaxWidth) {
            MeasureSpec.makeMeasureSpec(availableWidth, MeasureSpec.AT_MOST)
        } else {
            MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)
        }

        var lineWidth = 0
        var lineHeight = 0
        var maxLineWidth = 0
        var totalHeight = 0

        for (index in 0 until childCount) {
            val child = getChildAt(index)
            if (child.visibility == View.GONE) continue
            val params = child.layoutParams as MarginLayoutParams
            val horizontalMargins = params.leftMargin + params.rightMargin
            val verticalMargins = params.topMargin + params.bottomMargin
            val childMaxWidth = if (hasMaxWidth) {
                MeasureSpec.makeMeasureSpec(max(0, availableWidth - horizontalMargins), MeasureSpec.AT_MOST)
            } else {
                childWidthSpec
            }
            child.measure(
                getChildMeasureSpec(childMaxWidth, 0, params.width),
                getChildMeasureSpec(heightMeasureSpec, paddingTop + paddingBottom + verticalMargins, params.height),
            )
            val childWidth = child.measuredWidth + horizontalMargins
            val childHeight = child.measuredHeight + verticalMargins

            if (lineWidth > 0 && lineWidth + childWidth > availableWidth) {
                maxLineWidth = max(maxLineWidth, lineWidth)
                totalHeight += lineHeight
                lineWidth = childWidth
                lineHeight = childHeight
            } else {
                lineWidth += childWidth
                lineHeight = max(lineHeight, childHeight)
            }
        }
        maxLineWidth = max(maxLineWidth, lineWidth)
        totalHeight += lineHeight

        val desiredWidth = maxLineWidth + paddingLeft + paddingRight
        val desiredHeight = totalHeight + paddingTop + paddingBottom
        setMeasuredDimension(
            resolveSize(desiredWidth, widthMeasureSpec),
            resolveSize(desiredHeight, heightMeasureSpec),
        )
    }

    override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
        val availableWidth = max(0, right - left - paddingLeft - paddingRight)
        val isRtl = layoutDirection == View.LAYOUT_DIRECTION_RTL
        var cursorX = 0
        var cursorY = paddingTop
        var lineHeight = 0

        for (index in 0 until childCount) {
            val child = getChildAt(index)
            if (child.visibility == View.GONE) continue
            val params = child.layoutParams as MarginLayoutParams
            val childWidth = child.measuredWidth + params.leftMargin + params.rightMargin
            val childHeight = child.measuredHeight + params.topMargin + params.bottomMargin

            if (cursorX > 0 && cursorX + childWidth > availableWidth) {
                cursorX = 0
                cursorY += lineHeight
                lineHeight = 0
            }

            val childTop = cursorY + params.topMargin
            val childLeft = if (isRtl) {
                (right - left - paddingRight) - cursorX - params.rightMargin - child.measuredWidth
            } else {
                paddingLeft + cursorX + params.leftMargin
            }
            child.layout(
                childLeft,
                childTop,
                childLeft + child.measuredWidth,
                childTop + child.measuredHeight,
            )

            cursorX += childWidth
            lineHeight = max(lineHeight, childHeight)
        }
    }

    override fun generateDefaultLayoutParams(): LayoutParams =
        MarginLayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT)

    override fun generateLayoutParams(attrs: AttributeSet?): LayoutParams =
        MarginLayoutParams(context, attrs)

    override fun generateLayoutParams(params: LayoutParams?): LayoutParams =
        MarginLayoutParams(params)

    override fun checkLayoutParams(params: LayoutParams?): Boolean =
        params is MarginLayoutParams
}
